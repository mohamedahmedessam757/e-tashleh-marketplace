export const PLATFORM_VIDEO_KEYS = [
    'loyalty',
    'accountRecovery',
    'referrals',
    'bulkOrder',
    'customerRegistration',
    'matching',
    'merchantRegistration',
    'orderGuarantee',
    'orderJourney',
    'returns',
    'shipping',
] as const;

export type PlatformVideoKey = (typeof PLATFORM_VIDEO_KEYS)[number];

export type PlatformVideoIcon = 'play' | 'package' | 'layers';

export interface PlatformVideo {
    src: string;
    captionAr: string;
    captionEn: string;
    icon: PlatformVideoIcon;
}

const VIDEO_BASE = 'https://e-tashleh.net/videos';

export const PLATFORM_VIDEOS: Record<PlatformVideoKey, PlatformVideo> = {
    loyalty: {
        src: `${VIDEO_BASE}/AccountLoyalty-4K.mp4`,
        captionAr: 'آلية عمل الولاء في المنصة',
        captionEn: 'How loyalty works',
        icon: 'play',
    },
    accountRecovery: {
        src: `${VIDEO_BASE}/AccountRecovery-4K.mp4`,
        captionAr: 'طريقة استرجاع الحساب',
        captionEn: 'How to recover your account',
        icon: 'play',
    },
    referrals: {
        src: `${VIDEO_BASE}/AccountReferrals-4K.mp4`,
        captionAr: 'آلية عمل الإحالات',
        captionEn: 'How referrals work',
        icon: 'play',
    },
    bulkOrder: {
        src: `${VIDEO_BASE}/BulkOrderJourney-4K.mp4`,
        captionAr: 'رحلة الطلب المجمع',
        captionEn: 'Bulk order journey',
        icon: 'layers',
    },
    customerRegistration: {
        src: `${VIDEO_BASE}/CustomerRegistration-4K.mp4`,
        captionAr: 'طريقة تسجيل العميل',
        captionEn: 'How customer signup works',
        icon: 'play',
    },
    matching: {
        src: `${VIDEO_BASE}/MatchingJourney-4K.mp4`,
        captionAr: 'مرحلة مطابقة القطعة',
        captionEn: 'Part matching stage',
        icon: 'play',
    },
    merchantRegistration: {
        src: `${VIDEO_BASE}/MerchantRegistration.mp4`,
        captionAr: 'طريقة تسجيل التاجر',
        captionEn: 'How merchant signup works',
        icon: 'play',
    },
    orderGuarantee: {
        src: `${VIDEO_BASE}/OrderGuarantee-4K.mp4`,
        captionAr: 'ضمان الطلب في المنصة',
        captionEn: 'Order guarantee',
        icon: 'play',
    },
    orderJourney: {
        src: `${VIDEO_BASE}/OrderJourney-4K.mp4`,
        captionAr: 'رحلة الطلب المفرد',
        captionEn: 'Single order journey',
        icon: 'package',
    },
    returns: {
        src: `${VIDEO_BASE}/ReturnsJourney-4K.mp4`,
        captionAr: 'الاستلام والإرجاع خلال 24 ساعة',
        captionEn: 'Delivery and the 24-hour return',
        icon: 'play',
    },
    shipping: {
        src: `${VIDEO_BASE}/ShippingJourney-4K.mp4`,
        captionAr: 'مرحلة الشحن',
        captionEn: 'Shipping stage',
        icon: 'play',
    },
};
