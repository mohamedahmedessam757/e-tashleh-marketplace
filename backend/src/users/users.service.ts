import { Injectable, ConflictException, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import * as bcrypt from 'bcrypt';
import { Prisma, User } from '@prisma/client';
import { normalizeSearchQuery, resolveUserIds } from '../common/search/admin-entity-search.util';
import { NotificationsService } from '../notifications/notifications.service';
import { AccountAccessNotifyService } from '../notifications/account-access-notify.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { ActorType } from '@prisma/client';
import { enrichSessionLocations } from '../common/ip/ip-geolocation.util';
import {
  buildAdminPayoutMethods,
  redactAdminPayoutMethods,
  shouldHideFullIbanForViewer,
} from '../payments/payout-account.util';
import {
  evaluateReferralSignupRisk,
  isValidReferralCodeFormat,
  normalizeClientIp,
  normalizeReferralCode,
  REFERRAL_SAME_IP_DAILY_CAP,
} from '../loyalty/referral-fraud.util';
import { normalizeEmail } from '../common/email/email-normalize.util';
import { gulfPhoneLookupVariants, normalizeGulfPhone } from '../common/phone/gulf-phone.util';

/** Duplicate-identity errors carry a stable code + Arabic text so the UI can localise them. */
export function emailAlreadyRegisteredError(): ConflictException {
  return new ConflictException({
    statusCode: 409,
    code: 'EMAIL_ALREADY_REGISTERED',
    message: 'This email is already registered. Please use a different email or sign in.',
    messageAr: 'هذا البريد الإلكتروني مسجّل مسبقاً. استخدم بريداً آخر أو سجّل الدخول.',
  });
}

export function phoneAlreadyRegisteredError(): ConflictException {
  return new ConflictException({
    statusCode: 409,
    code: 'PHONE_ALREADY_REGISTERED',
    message: 'This phone number is already registered. Please use a different number or sign in.',
    messageAr: 'رقم الجوال هذا مسجّل مسبقاً. استخدم رقماً آخر أو سجّل الدخول.',
  });
}

/**
 * Prisma (esp. with driver adapters) does not always expose `meta.target` as a plain
 * array, so inspect the whole meta payload for the violated column / constraint name.
 */
function uniqueViolationMentions(error: unknown, field: 'email' | 'phone'): boolean {
  try {
    const meta = (error as { meta?: unknown })?.meta;
    return JSON.stringify(meta ?? {}).toLowerCase().includes(field);
  } catch {
    return false;
  }
}

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private accountAccessNotify: AccountAccessNotifyService,
    private auditLogs: AuditLogsService
  ) { }

  async create(rawDto: CreateUserDto): Promise<User> {
    // Canonical identity: one mailbox / one mobile number = one account, whatever the casing
    // or formatting the client typed ("Khurayef@Yahoo.com", "0536…", "+9660536…", "٩٦٦٥٣٦…").
    const normalizedPhone = rawDto.phone?.trim()
      ? normalizeGulfPhone(rawDto.phone, rawDto.countryCode)
      : undefined;
    const createUserDto: CreateUserDto = {
      ...rawDto,
      email: normalizeEmail(rawDto.email),
      ...(normalizedPhone ? { phone: normalizedPhone } : {}),
    };

    if (await this.findByEmail(createUserDto.email)) {
      throw emailAlreadyRegisteredError();
    }
    if (createUserDto.phone && (await this.findByPhone(createUserDto.phone, createUserDto.countryCode))) {
      throw phoneAlreadyRegisteredError();
    }

    const hashedPassword = await bcrypt.hash(createUserDto.password, 10);

    // Notifications use the non-transactional client; run them only after commit so a
    // rolled-back signup never leaves admin alerts pointing at a user that does not exist.
    const afterCommit: Array<() => Promise<unknown>> = [];

    try {
      const createdUser = await this.prisma.$transaction(async (tx) => {
        // Generate unique referral code
        let referralCode = '';
        let isUniqueCode = false;
        while (!isUniqueCode) {
          referralCode = Math.random().toString(36).substring(2, 8).toUpperCase();
          const existing = await tx.user.findUnique({ where: { referralCode } });
          if (!existing) isUniqueCode = true;
        }

        // Resolve Referrer — invalid codes fail loudly; fraud heuristics may skip the link
        let referredById: string | null = null;
        const signupIp = normalizeClientIp(createUserDto.registrationIp);
        const incomingReferralCode = normalizeReferralCode(createUserDto.referralCode);

        if (incomingReferralCode) {
          if (!isValidReferralCodeFormat(incomingReferralCode)) {
            throw new BadRequestException({
              statusCode: 400,
              error: 'INVALID_REFERRAL_CODE',
              message: 'The referral code is invalid.',
              messageAr: 'كود الإحالة غير صالح.',
            });
          }

          console.log(`[UsersService] Referral code received: '${incomingReferralCode}' for new user: ${createUserDto.email}`);
          const referrer = await tx.user.findUnique({
            where: { referralCode: incomingReferralCode },
            select: {
              id: true,
              email: true,
              lastLoginIp: true,
              Session: {
                take: 8,
                orderBy: { lastActive: 'desc' },
                select: { ip: true },
              },
            },
          });

          if (!referrer) {
            throw new BadRequestException({
              statusCode: 400,
              error: 'INVALID_REFERRAL_CODE',
              message: 'The referral code is invalid or expired.',
              messageAr: 'كود الإحالة غير صالح أو منتهي.',
            });
          }

          const windowStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
          let recentSameIpLinksForReferrer = 0;
          if (signupIp) {
            recentSameIpLinksForReferrer = await tx.user.count({
              where: {
                referredById: referrer.id,
                createdAt: { gte: windowStart },
                lastLoginIp: signupIp,
              },
            });
          }

          const risk = evaluateReferralSignupRisk({
            signupIp,
            referrerLastLoginIp: referrer.lastLoginIp,
            referrerRecentIps: referrer.Session.map((s) => s.ip),
            recentSameIpLinksForReferrer,
            sameIpDailyCap: REFERRAL_SAME_IP_DAILY_CAP,
          });

          if (!risk.allowLink) {
            await this.auditLogs.logAction(
              {
                action: 'REFERRAL_LINK_BLOCKED',
                entity: 'USER_REFERRAL',
                actorType: 'SYSTEM',
                actorName: 'ReferralFraudGuard',
                reason: risk.reason,
                metadata: {
                  referralCode: incomingReferralCode,
                  referrerId: referrer.id,
                  signupIp,
                  recentSameIpLinksForReferrer,
                  reason: risk.reason,
                  email: createUserDto.email,
                },
              },
              tx,
            );
            console.warn(
              `[UsersService] Referral link blocked (${risk.reason}) for code '${incomingReferralCode}' signupIp=${signupIp}`,
            );
          } else {
            referredById = referrer.id;
            console.log(`[UsersService] Referral LINKED. New user will be linked to referrer: ${referrer.id} (${referrer.email})`);
          }
        }

        const user = await tx.user.create({
          data: {
            passwordHash: hashedPassword,
            email: createUserDto.email,
            name: createUserDto.name,
            phone: createUserDto.phone,
            countryCode: createUserDto.countryCode,
            country: createUserDto.country,
            role: createUserDto.role || 'CUSTOMER',
            referralCode,
            referredById,
            referralStartsAt: referredById ? new Date() : null,
            ...(signupIp ? { lastLoginIp: signupIp } : {}),
          },
        });

        // Increment referralCount on the referrer immediately upon successful registration
        // (Financial reward fires per completed order during the 6-month window via processReferralReward)
        if (referredById) {
          await tx.user.update({
            where: { id: referredById },
            data: { referralCount: { increment: 1 } }
          });
          
          // Notify the referrer with a "Premium" congratulatory message
          const referrerId = referredById;
          afterCommit.push(() =>
            this.notificationsService.create({
              recipientId: referrerId,
              recipientRole: 'CUSTOMER', // Referrals are for customers/users
              type: 'referral',
              titleAr: 'إحالة ناجحة! 🎉',
              titleEn: 'Successful Referral! 🎉',
              messageAr: `خبر رائع! لقد انضم عضو جديد للمنصة من خلال رابطك الخاص. أنت الآن أقرب لربح مكافآتك القادمة، شكراً لمساندتك لنا! 🌟`,
              messageEn: `Great news! A new member has joined using your link. You're now one step closer to your next reward. Thanks for sharing the success! 🌟`,
              link: '/dashboard/wallet'
            }),
          );

          console.log(`[UsersService] Referral count incremented for referrer: ${referredById}`);
        }

        // If user is a VENDOR, create a Store record immediately
        if (createUserDto.role === 'VENDOR') {
          // Generate a unique store code
          let generatedStoreCode = '';
          let isUnique = false;
          while (!isUnique) {
            generatedStoreCode = 'D-' + String(Math.floor(1000 + Math.random() * 9000));
            const existing = await tx.store.findUnique({ where: { storeCode: generatedStoreCode } });
            if (!existing) isUnique = true;
          }

          const licenseExpiryRaw =
            createUserDto.contractData?.secondPartyData?.licenseExpiry ||
            createUserDto.documents?.find((d) => d.type === 'LICENSE')?.expiresAt ||
            null;
          const licenseExpiryDate = licenseExpiryRaw
            ? new Date(String(licenseExpiryRaw))
            : null;
          const licenseExpiryValid =
            licenseExpiryDate && !Number.isNaN(licenseExpiryDate.getTime())
              ? licenseExpiryDate
              : null;

          const registeredName = typeof createUserDto.storeName === 'string'
            ? createUserDto.storeName.trim()
            : '';
          const registrationDocuments = (createUserDto.documents || []).filter(
            (doc) => doc.type !== 'AUTH_LETTER' && Boolean(doc.url),
          );

          const store = await tx.store.create({
            data: {
              ownerId: user.id,
              name: registeredName || `${createUserDto.name}'s Store`,
              description: createUserDto.description,
              storeCode: generatedStoreCode,
              // Registration already includes the merchant documents, so the store enters admin review.
              // PENDING_DOCUMENTS stays reserved for stores that still have no uploaded documents.
              status: registrationDocuments.length > 0 ? 'PENDING_REVIEW' : 'PENDING_DOCUMENTS',
              address: createUserDto.address,
              lat: createUserDto.lat,
              lng: createUserDto.lng,
              category: createUserDto.category,
              selectedMakes: createUserDto.selectedMakes || [],
              selectedModels: createUserDto.selectedModels || [],
              customMake: createUserDto.customMake || null,
              customModel: createUserDto.customModel || null,
              contractId: createUserDto.contractData?.contractId || createUserDto.contractId || null,
              contractAcceptedAt: (createUserDto.contractData || createUserDto.contractId) ? new Date() : null,
              licenseExpiry: licenseExpiryValid,
            }
          });

          // Create Contract Acceptance if data provided
          if (createUserDto.contractData) {
            const secondParty = (createUserDto.contractData.secondPartyData || {}) as Record<string, unknown>;
            const managerName = typeof secondParty.managerName === 'string' ? secondParty.managerName.trim() : '';
            const incomingSignature = (createUserDto.contractData.signatureData || {}) as Record<string, unknown>;
            await tx.contractAcceptance.create({
              data: {
                storeId: store.id,
                contractId: createUserDto.contractData.contractId,
                contractVersion: createUserDto.contractData.contractVersion,
                secondPartyData: {
                  ...secondParty,
                  ...(registeredName ? { companyName: registeredName } : {}),
                },
                signatureData: {
                  ...incomingSignature,
                  ...(managerName ? { signedName: managerName } : {}),
                },
                firstPartySnapshot: createUserDto.contractData.firstPartySnapshot || {},
                contentArSnapshot: createUserDto.contractData.contentArSnapshot,
                contentEnSnapshot: createUserDto.contractData.contentEnSnapshot,
                ipAddress: createUserDto.contractData.ipAddress,
                userAgent: createUserDto.contractData.userAgent,
                acceptedAt: new Date()
              }
            });
          }

          // Create Store Documents if provided
          if (registrationDocuments.length > 0) {
            await tx.storeDocument.createMany({
              data: registrationDocuments.map(doc => {
                const raw =
                  doc.expiresAt ||
                  (doc.type === 'LICENSE' ? licenseExpiryRaw : null);
                const parsed = raw ? new Date(String(raw)) : null;
                const expiresAt =
                  parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
                return {
                  storeId: store.id,
                  docType: doc.type,
                  fileUrl: doc.url,
                  status: 'pending',
                  expiresAt,
                };
              })
            });
          }

          // Notify Admin about new Store Registration
          const storeDisplayName = registeredName || createUserDto.name;
          afterCommit.push(() =>
            this.notificationsService.notifyAdmins({
              type: 'system',
              titleAr: 'متجر جديد قيد المراجعة 🏪',
              titleEn: 'New Store Pending Review 🏪',
              messageAr: `قام (${storeDisplayName}) بالتسجيل كتاجر جديد. يرجى مراجعة المستندات.`,
              messageEn: `(${storeDisplayName}) has registered as a new merchant. Please review their documents.`,
              link: `/admin/stores/${store.id}`,
              metadata: { storeId: store.id, ownerId: user.id }
            }),
          );
        } else {
          // Notify Admin about new Customer Registration (Broadcasting to all Admins)
          afterCommit.push(() =>
            this.notificationsService.notifyAdmins({
              type: 'system',
              titleAr: 'عضو جديد في المنصة 👤',
              titleEn: 'New Member Joined 👤',
              messageAr: `انضم العضو (${user.name || user.email}) إلى المنصة كـ ${user.role === 'CUSTOMER' ? 'عميل' : 'مستخدم'}.`,
              messageEn: `User (${user.name || user.email}) has joined the platform as a ${user.role.toLowerCase()}.`,
              link: user.role === 'CUSTOMER' ? `/dashboard/customer-profile/${user.id}` : undefined,
              metadata: { userId: user.id, role: user.role }
            }),
          );
        }

        // Seed language preference from registration UI (default ar) so EN signups stay English.
        // Upsert: DB trigger `trg_create_user_settings` already inserts the row on user INSERT.
        const preferredLanguage =
          createUserDto.preferredLanguage === 'en' ? 'en' : 'ar';
        await tx.userSettings.upsert({
          where: { userId: user.id },
          create: {
            userId: user.id,
            preferredLanguage,
            language: preferredLanguage,
          },
          update: {
            preferredLanguage,
            language: preferredLanguage,
          },
        });

        // 2026 Audit Trail: Log new account creation
        await this.auditLogs.logAction({
          action: 'CREATE',
          entity: 'USER',
          actorType: user.role === 'VENDOR' ? ActorType.VENDOR : ActorType.CUSTOMER,
          actorId: user.id,
          actorName: user.name || user.email,
          newState: user.role,
          reason: user.role === 'VENDOR' ? 'New Merchant Registration' : 'New Customer Registration',
          metadata: { 
            email: user.email, 
            role: user.role, 
            country: user.country,
            referredById: user.referredById,
            preferredLanguage,
          }
        }, tx);

        return user;
      });

      const results = await Promise.allSettled(afterCommit.map((run) => run()));
      for (const r of results) {
        if (r.status === 'rejected') {
          console.error('[UsersService] Post-registration notification failed:', r.reason);
        }
      }

      return createdUser;
    } catch (error) {
      if (error?.code === 'P2002') {
        // Concurrent double-submit that slipped past the pre-checks above.
        if (uniqueViolationMentions(error, 'phone')) throw phoneAlreadyRegisteredError();
        if (uniqueViolationMentions(error, 'email')) throw emailAlreadyRegisteredError();
      }
      throw error;
    }
  }

  /**
   * Case-insensitive account lookup. New rows are always stored lower-case; the
   * fallback query (served by idx_users_email_lower) finds legacy mixed-case rows.
   */
  async findByEmail(email: string): Promise<User | null> {
    const normalized = normalizeEmail(email);
    if (!normalized) return null;

    const exact = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (exact) return exact;

    const legacy = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM users WHERE lower(email) = ${normalized} LIMIT 1
    `;
    return legacy[0]
      ? this.prisma.user.findUnique({ where: { id: legacy[0].id } })
      : null;
  }

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  /**
   * Uniqueness gate for every path that BINDS an email to an existing account (contact change,
   * recovery, admin-approved change). Case-insensitive, same canonicalisation as registration.
   */
  async assertEmailAvailable(email: string, excludeUserId?: string): Promise<void> {
    const normalized = normalizeEmail(email);
    if (!normalized) return;
    const rows = excludeUserId
      ? await this.prisma.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM users WHERE lower(email) = ${normalized} AND id <> ${excludeUserId}::uuid LIMIT 1
        `
      : await this.prisma.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM users WHERE lower(email) = ${normalized} LIMIT 1
        `;
    if (rows.length > 0) throw emailAlreadyRegisteredError();
  }

  /** Same as {@link assertEmailAvailable} for phones — every legacy spelling counts as taken. */
  async assertPhoneAvailable(
    phone: string,
    excludeUserId?: string,
    countryCode?: string | null,
  ): Promise<void> {
    const existing = await this.findByPhone(phone, countryCode, excludeUserId);
    if (existing) throw phoneAlreadyRegisteredError();
  }

  async findByPhone(
    phone: string,
    countryCode?: string | null,
    excludeUserId?: string,
  ): Promise<User | null> {
    // Normalize phone input to handle different formats query
    // detailed logic:
    // 1. If starts with +966, try also 05... and 966...
    // 2. If starts with 05, try also +966... and 966...
    // 3. effective way is to strip everything and search OR search by multiple known formats.

    // Let's assume input 'phone' is what frontend sent (e.g. +966500000000)
    // We want to find if this user exists stored as '0500000000' or '966500000000' or '+966500000000'

    let possibleFormats = [phone];

    // Clean string
    const clean = phone.replace(/\D/g, ''); // 966500000000

    // Generic Common Formats
    if (!possibleFormats.includes(clean)) possibleFormats.push(clean);

    // GCC Specific Logic (Saudi, UAE, Bahrain, Qatar, Kuwait, Oman)
    const prefixes = ['966', '971', '973', '974', '965', '968'];

    // Check if input starts with any GCC prefix
    for (const prefix of prefixes) {
      if (clean.startsWith(prefix)) {
        // Case 1: Input is International (9665...)
        // Try Local Format (e.g. 05...)
        const withoutPrefix = clean.substring(prefix.length);
        const local = '0' + withoutPrefix;
        const localNoZero = withoutPrefix;

        if (!possibleFormats.includes(local)) possibleFormats.push(local);
        if (!possibleFormats.includes(localNoZero)) possibleFormats.push(localNoZero);

        // Try International with +
        const withPlus = '+' + clean;
        if (!possibleFormats.includes(withPlus)) possibleFormats.push(withPlus);

        break; // Match found
      }
    }

    // Heuristic: If starts with 5 (likely Saudi/UAE missing prefix or zero)
    if (clean.startsWith('5')) {
      // 1. Try adding 0 -> 05...
      const withZero = '0' + clean;
      if (!possibleFormats.includes(withZero)) possibleFormats.push(withZero);

      // 2. Try adding GCC prefixes (Most likely Saudi 966)
      const saudi = '966' + clean;
      // Add more if needed, but Saudi is dominant

      if (!possibleFormats.includes(saudi)) possibleFormats.push(saudi);
      if (!possibleFormats.includes('+' + saudi)) possibleFormats.push('+' + saudi);
    }

    // Heuristic: If starts with 05 (Local)
    if (clean.startsWith('05')) {
      const withoutZero = clean.substring(1); // 5...
      // Try adding 966 to 5...
      const saudiIntl = '966' + withoutZero;
      if (!possibleFormats.includes(saudiIntl)) possibleFormats.push(saudiIntl);
      if (!possibleFormats.includes('+' + saudiIntl)) possibleFormats.push('+' + saudiIntl);
    }

    // Canonical variants: handles Arabic-Indic digits, "00966…", "+9660…" and whitespace,
    // so a number can never be re-registered just by changing how it is typed.
    for (const variant of gulfPhoneLookupVariants(phone, countryCode)) {
      if (!possibleFormats.includes(variant)) possibleFormats.push(variant);
    }

    // Use findFirst with OR
    return this.prisma.user.findFirst({
      where: {
        phone: { in: possibleFormats },
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
    });
  }

  async findByIdWithStore(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        store: {
          select: {
            id: true,
            name: true,
            status: true,
            licenseExpiry: true,
          }
        }
      }
    });
  }

  async update(id: string, data: { name?: string; avatar?: string }) {
    // Explicit field allow-list — never spread arbitrary client input into Prisma.
    const safeData: { name?: string; avatar?: string } = {};
    if (typeof data.name === 'string') safeData.name = data.name;
    if (typeof data.avatar === 'string') safeData.avatar = data.avatar;

    const user = await this.prisma.user.update({
      where: { id },
      data: safeData
    });

    // Notify user of profile update (Security Alert)
    this.notificationsService.create({
      recipientId: id,
      recipientRole: user.role, // Dispatched dynamically
      titleAr: 'تحديث الحساب (تنبيه أمني)',
      titleEn: 'Account Updated (Security Alert)',
      messageAr: 'تم تحديث بيانات ملفك الشخصي بنجاح. إذا لم تكن أنت، يرجى تغيير كلمة المرور.',
      messageEn: 'Your profile has been updated. If this was not you, please change your password.',
      type: 'SYSTEM',
      link: '/dashboard/profile' // Generic link, router handles it
    }).catch(e => console.error('Failed to dispatch profile update alert', e));

    return user;
  }

  // --- Administrative Methods (v2026 Ready) ---

  async adminFindAllCustomers(search?: string) {
    const q = normalizeSearchQuery(search);
    const where: Prisma.UserWhereInput = { role: 'CUSTOMER' };

    if (q) {
      const userIds = await resolveUserIds(this.prisma, q);
      where.id = userIds.length ? { in: userIds } : { in: [] };
    }

    const customers = await this.prisma.user.findMany({
      where,
      include: {
        orders: true,
        payments: {
          where: { status: 'SUCCESS' }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return customers.map(user => {
      const totalOrders = user.orders.length;
      const completedOrders = user.orders.filter(o => ['COMPLETED', 'DELIVERED'].includes(o.status));
      const successRate = totalOrders > 0 ? Math.round((completedOrders.length / totalOrders) * 100) : 0;

      // Calculate LTV objectively from successful payments
      const ltv = user.payments.reduce((sum, payment) => sum + Number(payment.totalAmount || 0), 0);

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status || 'ACTIVE',
        joinedAt: user.createdAt,
        avatar: user.avatar,
        ltv,
        successRate,
        ordersCount: totalOrders,
        adminNotes: user.adminNotes || ''
      };
    });
  }

  async adminSearchEntities(query: string) {
    if (!query || query.length < 2) return [];
    
    // Precise UUID check for conditional ID fetching
    const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(query);

    // 1. Fetch users by text fields
    const users = await this.prisma.user.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { email: { contains: query, mode: 'insensitive' } },
        ]
      },
      take: 5,
      select: { 
        id: true, 
        name: true, 
        email: true, 
        phone: true, 
        role: true 
      }
    });

    // 2. If it's a UUID, fetch direct user match separately to avoid Prisma type conflicts
    if (isUuid) {
      const directUser = await this.prisma.user.findUnique({
        where: { id: query },
        select: { id: true, name: true, email: true, phone: true, role: true }
      });
      if (directUser) users.push(directUser);
    }

    // 3. Fetch stores by text fields
    const stores = await this.prisma.store.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { storeCode: { contains: query, mode: 'insensitive' } },
        ]
      },
      take: 5,
      select: { 
        id: true, 
        name: true, 
        storeCode: true,
        owner: { 
          select: { 
            id: true,
            email: true,
            phone: true
          } 
        } 
      }
    });

    const results = [
      ...users.map(u => ({ 
        id: u.id, 
        name: u.name || u.email.split('@')[0], 
        email: u.email,
        phone: u.phone,
        type: u.role === 'VENDOR' ? 'MERCHANT' : 'CUSTOMER' 
      })),
      ...stores.map(s => ({ 
        id: s.owner?.id || s.id, 
        name: s.name, 
        email: s.owner?.email,
        phone: s.owner?.phone,
        type: 'MERCHANT',
        storeCode: s.storeCode
      }))
    ];

    // Deduplicate by ID
    return results.filter((v, i, a) => a.findIndex(t => (t.id === v.id)) === i);
  }

  async adminFindCustomerById(id: string, viewerId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        Session: {
          orderBy: { lastActive: 'desc' },
          take: 10,
          select: {
            id: true,
            userId: true,
            fingerprint: true,
            device: true,
            os: true,
            location: true,
            ip: true,
            lastActive: true,
            createdAt: true,
          },
        },
        securityLogs: {
          orderBy: { createdAt: 'desc' },
          take: 10
        },
        orders: {
          include: {
            acceptedOffer: {
              include: {
                store: { select: { id: true, name: true, logo: true, storeCode: true, status: true } },
              },
            },
            parts: {
              include: {
                offers: {
                  where: { status: 'accepted' }
                }
              }
            },
            payments: true,
            offers: {
              where: { status: 'accepted' }
            }
          },
          orderBy: { createdAt: 'desc' }
        },
        returns: {
          include: {
            order: true
          },
          orderBy: { createdAt: 'desc' }
        },
        disputes: {
          include: {
            order: true
          },
          orderBy: { createdAt: 'desc' }
        },
        payments: {
          include: {
            order: {
              select: { id: true, orderNumber: true, status: true }
            }
          },
          orderBy: { createdAt: 'desc' }
        },
        walletTransactions: {
          include: { payment: true },
          orderBy: { createdAt: 'desc' }
        },
        withdrawalRequests: {
          orderBy: { createdAt: 'desc' }
        },
        _count: {
          select: {
            violations: true,
            disputes: true,
            orders: true,
            referredUsers: true,
            invoices: true,
            returns: true
          }
        }
      }
    });

    if (!user || user.role !== 'CUSTOMER') {
      throw new NotFoundException('Customer not found');
    }

    const totalOrders = user.orders.length;
    const completedOrders = user.orders.filter(o => ['COMPLETED', 'DELIVERED'].includes(o.status));
    const successRate = totalOrders > 0 ? Math.round((completedOrders.length / totalOrders) * 100) : 0;
    
    // Calculate LTV/TotalSpent objectively from successful payments
    const successfulPayments = await this.prisma.paymentTransaction.findMany({
      where: { customerId: id, status: 'SUCCESS' }
    });
    const ltv = successfulPayments.reduce((sum, payment) => sum + Number(payment.totalAmount || 0), 0);

    // Calculate real-time Violation Score from active records (2026 integrity standard)
    const activeViolations = await this.prisma.violation.findMany({
      where: { targetUserId: id, status: 'ACTIVE' }
    });
    const violationScore = activeViolations.reduce((sum, v) => sum + v.points, 0);

    const enrichedSessions = await enrichSessionLocations(user.Session, {
      locale: 'en',
      onPersist: async (id, location) => {
        await this.prisma.session.update({
          where: { id },
          data: { location },
        });
      },
    });

    const payoutMethods = redactAdminPayoutMethods(
      buildAdminPayoutMethods(user),
      await shouldHideFullIbanForViewer(this.prisma, viewerId),
    );
    const safeUser: Record<string, unknown> = { ...user };
    for (const secretKey of ['passwordHash', 'otpCode', 'otpExpiresAt', 'bankIban', 'stripeAccountId', 'stripeCustomerId']) {
      delete safeUser[secretKey];
    }

    return {
      ...safeUser,
      Session: enrichedSessions,
      ltv,
      totalSpent: ltv, // Consistency for 2026 platform standards
      successRate,
      violationScore,
      status: user.status || 'ACTIVE',
      adminNotes: user.adminNotes || '',
      payoutMethods,
    };
  }

  async adminUpdateNotes(id: string, notes: string) {
    return this.prisma.user.update({
      where: { id },
      data: { adminNotes: notes }
    });
  }

  async adminUpdateStatus(
    id: string,
    status: 'ACTIVE' | 'SUSPENDED' | 'BLOCKED',
    reason?: string,
    suspendedUntil?: Date | null,
    durationDays?: number | null,
  ) {
    const isBan = status === 'SUSPENDED' || status === 'BLOCKED';
    const effectiveUntil =
      status === 'SUSPENDED' && suspendedUntil ? suspendedUntil : null;

    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: {
          status,
          suspendReason: isBan ? (reason ?? null) : null,
          suspendedUntil: effectiveUntil,
        },
      });

      await tx.auditLog.create({
        data: {
          action: isBan ? 'USER_BAN' : 'USER_ACTIVATE',
          entity: 'USER',
          actorType: 'ADMIN',
          actorId: id,
          reason: reason || 'Administrative status toggle',
          newState: status,
          metadata: {
            adminAction: true,
            suspendedUntil: effectiveUntil?.toISOString() ?? null,
            durationDays: durationDays ?? null,
            timestamp: new Date().toISOString(),
          },
        },
      });

      await this.notificationsService.notifyAdmins({
        titleAr: isBan ? 'تم إيقاف حساب مستخدم ⛔' : 'تم تفعيل حساب مستخدم ✅',
        titleEn: isBan ? 'User Account Suspended ⛔' : 'User Account Activated ✅',
        messageAr: `قام أدمن بتغيير حالة المستخدم (${updated.name || updated.email}) إلى ${status}. السبب: ${reason || 'لا يوجد'}`,
        messageEn: `Admin changed status for user (${updated.name || updated.email}) to ${status}. Reason: ${reason || 'None'}`,
        type: 'SECURITY',
        metadata: { userId: id, status },
      });

      return updated;
    });

    const scope =
      user.role === 'VENDOR'
        ? 'MERCHANT'
        : ['ADMIN', 'SUPER_ADMIN', 'SUPPORT', 'VERIFICATION_OFFICER', 'ACCOUNTANT'].includes(
              user.role,
            )
          ? 'ADMIN'
          : 'CUSTOMER';

    void this.accountAccessNotify.notify({
      recipientId: id,
      recipientRole: user.role,
      scope: scope as 'CUSTOMER' | 'MERCHANT' | 'ADMIN',
      action: isBan ? 'BAN' : 'UNBAN',
      banKind: status === 'BLOCKED' ? 'PERMANENT' : status === 'SUSPENDED' ? 'TEMPORARY' : 'NONE',
      reason,
      suspendedUntil: effectiveUntil,
      durationDays: durationDays ?? null,
      recipientName: user.name,
    });

    return user;
  }

  async adminUpdateCustomer(id: string, data: { name?: string; email?: string; country?: string; phone?: string }) {
    // Explicit allow-list prevents an admin (or limited admin) from escalating
    // role / balance / status via a crafted request body.
    const safeData: Prisma.UserUpdateInput = { updatedAt: new Date() };
    if (typeof data.name === 'string') safeData.name = data.name;
    if (typeof data.email === 'string') {
      const nextEmail = normalizeEmail(data.email);
      const current = await this.prisma.user.findUnique({ where: { id }, select: { email: true } });
      safeData.email = nextEmail;
      // An admin-typed address has not been proven by its owner yet.
      if (current && normalizeEmail(current.email) !== nextEmail) {
        safeData.emailVerifiedAt = null;
      }
    }
    if (typeof data.country === 'string') safeData.country = data.country;
    if (typeof data.phone === 'string') {
      const current = await this.prisma.user.findUnique({ where: { id }, select: { phone: true } });
      safeData.phone = data.phone;
      // An admin-typed number has not been proven by its owner yet.
      if (!current || current.phone !== data.phone) {
        safeData.phoneVerifiedAt = null;
      }
    }

    return this.prisma.user.update({
      where: { id },
      data: safeData
    });
  }

  async adminUpdateRestrictions(id: string, adminId: string, data: { 
    withdrawalsFrozen?: boolean;
    withdrawalFreezeNote?: string;
    withdrawalFreezeSignature?: string;
    orderLimit?: number;
    restrictionAlertMessage?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id } });
      if (!user) throw new ConflictException('User not found');

      const updated = await tx.user.update({
        where: { id },
        data: {
          withdrawalsFrozen: data.withdrawalsFrozen ?? user.withdrawalsFrozen,
          withdrawalFreezeNote: data.withdrawalFreezeNote ?? user.withdrawalFreezeNote,
          withdrawalFreezeSignature: data.withdrawalFreezeSignature ?? user.withdrawalFreezeSignature,
          orderLimit: data.orderLimit ?? user.orderLimit,
          restrictionAlertMessage: data.restrictionAlertMessage ?? user.restrictionAlertMessage,
          updatedAt: new Date()
        }
      });

      // Audit Log
      await this.auditLogs.logAction({
        action: 'USER_RESTRICTIONS_UPDATE',
        entity: 'USER',
        actorType: ActorType.ADMIN,
        actorId: adminId,
        newState: JSON.stringify(data),
        reason: 'Administrative restriction update',
        metadata: { userId: id, ...data }
      }, tx);

      // 3. Notify User of changes
      if (data.withdrawalsFrozen !== undefined && data.withdrawalsFrozen !== user.withdrawalsFrozen) {
        this.notificationsService.create({
          recipientId: id,
          recipientRole: user.role,
          titleAr: data.withdrawalsFrozen ? '🔒 تنبيه أمني: تجميد السحب' : '✅ تم استعادة صلاحيات السحب',
          titleEn: data.withdrawalsFrozen ? '🔒 Security Alert: Withdrawals Frozen' : '✅ Withdrawal Access Restored',
          messageAr: data.withdrawalsFrozen 
            ? `تم تعليق ميزة سحب الأموال مؤقتاً لضمان سلامة حسابك. السبب: ${data.withdrawalFreezeNote || 'مراجعة أمنية'}. يرجى مراجعة الدعم الفني.`
            : 'تم رفع القيد عن عمليات السحب لحسابك بنجاح. يمكنك الآن تحويل أرباحك ومكافآتك بشكل طبيعي.',
          messageEn: data.withdrawalsFrozen 
            ? `Withdrawal features have been temporarily suspended to ensure account security. Reason: ${data.withdrawalFreezeNote || 'Security Review'}. Please contact support.`
            : 'The restriction on withdrawals has been successfully removed. You can now transfer your profits and rewards normally.',
          type: 'SECURITY',
          link: '/dashboard/wallet'
        }).catch(() => {});
      }

      if (data.orderLimit !== undefined && data.orderLimit !== user.orderLimit) {
        this.notificationsService.create({
          recipientId: id,
          recipientRole: user.role,
          titleAr: '⚖️ تحديث في سياسة الطلبات',
          titleEn: '⚖️ Order Policy Update',
          messageAr: data.orderLimit === -1 
            ? 'تم رفع كافة القيود عن عدد الطلبات المسموح بها لحسابك.'
            : `تم تحديث الحد الأقصى للطلبات المسموح بها لحسابك إلى (${data.orderLimit}) طلبات.`,
          messageEn: data.orderLimit === -1
            ? 'All limits on the number of allowed orders have been removed from your account.'
            : `The maximum number of allowed orders for your account has been updated to (${data.orderLimit}).`,
          type: 'SYSTEM',
          link: '/dashboard'
        }).catch(() => {});
      }

      if (data.restrictionAlertMessage && data.restrictionAlertMessage !== user.restrictionAlertMessage) {
        this.notificationsService.create({
          recipientId: id,
          recipientRole: user.role,
          titleAr: '📢 تنبيه إداري جديد',
          titleEn: '📢 New Administrative Alert',
          messageAr: data.restrictionAlertMessage,
          messageEn: data.restrictionAlertMessage,
          type: 'SYSTEM',
          link: '/dashboard'
        }).catch(() => {});
      }

      return updated;
    });
  }

  async adminClearRestrictions(id: string, adminId: string, signatureData?: any) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id } });
      if (!user) throw new ConflictException('User not found');

      const updated = await tx.user.update({
        where: { id },
        data: {
          withdrawalsFrozen: false,
          withdrawalFreezeNote: '',
          withdrawalFreezeSignature: signatureData?.adminSignatureImage || null,
          orderLimit: -1,
          restrictionAlertMessage: '',
          updatedAt: new Date()
        }
      });

      // Audit Log
      await this.auditLogs.logAction({
        action: 'USER_RESTRICTIONS_CLEAR',
        entity: 'USER',
        actorType: ActorType.ADMIN,
        actorId: adminId,
        newState: 'ALL_CLEARED',
        reason: 'Administrative restriction reset',
        metadata: { 
          userId: id,
          signatureImage: signatureData?.adminSignatureImage,
          signatureType: signatureData?.adminSignatureType
        }
      }, tx);

      // 3. Notify User
      this.notificationsService.create({
        recipientId: id,
        recipientRole: user.role,
        titleAr: '🎉 تم استعادة الوصول الكامل',
        titleEn: '🎉 Full Access Restored',
        messageAr: 'تهانينا! لقد تم إزالة كافة القيود الإدارية عن حسابك بنجاح. يمكنك الآن استخدام كافة ميزات المنصة والاستمتاع بكامل صلاحياتك التشغيلية.',
        messageEn: 'Congratulations! All administrative restrictions have been successfully removed from your account. You now have full access to all platform features and operational privileges.',
        type: 'SECURITY',
        link: '/dashboard'
      }).catch(() => {});

      return updated;
    });
  }

  /**
   * Updates customer return/dispute statistics (2026 Risk Management)
   * This method increments counters and recalculates the cached return rate.
   */
  async updateCustomerReturnStats(userId: string, isNegativeOutcome: boolean, tx?: any) {
    const prisma = tx || this.prisma;
    
    // Fetch current stats to ensure atomic-like precision in logic
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { 
        totalDeliveredOrders: true, 
        totalReturnDisputeOrders: true 
      }
    });

    if (!user) return;

    let totalDelivered = user.totalDeliveredOrders;
    let totalNegative = user.totalReturnDisputeOrders;

    if (isNegativeOutcome) {
      totalNegative += 1;
    } else {
      totalDelivered += 1;
    }

    // Rate is calculated as (Returns+Disputes) / (Delivered Orders)
    // An order must be delivered to be eligible for the 'negative' count in this metric
    const rate = totalDelivered > 0 ? (totalNegative / totalDelivered) : 0;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        totalDeliveredOrders: totalDelivered,
        totalReturnDisputeOrders: totalNegative,
        cachedReturnRate: rate
      }
    });

    // --- 2026 Risk Trigger Logic ---
    // Threshold: > 15% return/dispute rate
    if (rate > 0.15) {
      await this.triggerRiskAlert(userId, rate, totalDelivered, totalNegative, prisma);
    }
    // -------------------------------

    return updatedUser;
  }

  /**
   * Evaluates if a user should be flagged for high return rates (2026 Governance)
   * This logic is atomic and idempotent to prevent spamming notifications.
   */
  private async triggerRiskAlert(userId: string, rate: number, delivered: number, negative: number, tx: any) {
    // 1. Check for existing PENDING_REVIEW alerts to avoid duplication of administrative workload
    const existingAlert = await tx.customerRiskAlert.findFirst({
      where: {
        userId,
        status: 'PENDING_REVIEW'
      }
    });

    if (existingAlert) return;

    // 2. Create the System Alert record
    const alert = await tx.customerRiskAlert.create({
      data: {
        userId,
        returnRate: rate,
        deliveredCount: delivered,
        negativeCount: negative,
        status: 'PENDING_REVIEW'
      }
    });

    // 3. Notify Admins (Standard 2026 Security/Alerting)
    await this.notificationsService.notifyAdmins({
      type: 'SECURITY',
      titleAr: 'تنبيه: معدل مرتجعات مرتفع لعميل ⚠️',
      titleEn: 'Alert: High Customer Return Rate ⚠️',
      messageAr: `العميل تجاوز عتبة الـ 15% (المعدل الحالي: ${(rate * 100).toFixed(1)}%). إجمالي الطلبات: ${delivered}، المرتجعات/النزاعات: ${negative}.`,
      messageEn: `Customer exceeded the 15% threshold (Current rate: ${(rate * 100).toFixed(1)}%). Total orders: ${delivered}, Returns/Disputes: ${negative}.`,
      link: '/admin/risk-management', 
      metadata: { userId, alertId: alert.id, rate }
    });

    // 4. Notify Customer (Proactive Account Reliability Communication)
    // This is handled via the notifications service to ensure delivery across multiple channels
    await this.notificationsService.create({
      recipientId: userId,
      recipientRole: 'CUSTOMER',
      type: 'SYSTEM',
      titleAr: 'تنبيه بخصوص موثوقية الحساب ⚖️',
      titleEn: 'Account Reliability Alert ⚖️',
      messageAr: 'نود لفت انتباهكم إلى ارتفاع نسبة المرتجعات في حسابكم. الحفاظ على سجل إيجابي يضمن لكم تجربة تسوق أفضل واستمرارية كامل الصلاحيات.',
      messageEn: 'We noticed an increase in return/dispute rates on your account. Maintaining a positive record ensures a better shopping experience and full account privileges.',
      link: '/dashboard/reliability'
    }).catch(err => console.error('[Risk Alert] Failed to notify customer:', err));

    return alert;
  }

  async getUserSettings(userId: string) {
    const settings = await this.prisma.userSettings.findUnique({
      where: { userId },
    });
    return settings ?? { userId, autoTranslateChat: false };
  }

  async updateUserSettings(
    userId: string,
    data: { autoTranslateChat?: boolean; preferredLanguage?: 'ar' | 'en' },
  ) {
    const preferredLanguage =
      data.preferredLanguage === 'en' ? 'en' : data.preferredLanguage === 'ar' ? 'ar' : undefined;

    return this.prisma.userSettings.upsert({
      where: { userId },
      create: {
        userId,
        autoTranslateChat: data.autoTranslateChat ?? false,
        preferredLanguage: preferredLanguage ?? 'ar',
      },
      update: {
        ...(data.autoTranslateChat !== undefined
          ? { autoTranslateChat: data.autoTranslateChat }
          : {}),
        ...(preferredLanguage !== undefined ? { preferredLanguage } : {}),
        updatedAt: new Date(),
      },
    });
  }
}

