import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { FinancialConfigService } from '../common/financial-config.service';
import {
  AdminDateRange,
  buildAdminDateRange,
  buildPaymentDateFilter,
  refundRecognizedWhere,
} from './admin-financial-metrics.util';
import { loadMerchantObligationsLedger } from './store-settlement-liabilities.util';
import {
  AccountingReportId,
  EXPORT_ROW_CAP,
  assertPeriodWithinLimit,
  assertReportId,
  assertStoreId,
  carrierLabel,
  casePartyAmounts,
  clampPage,
  netSales,
  netStoredCommission,
  num,
  overviewNetCommission,
  overviewNetPlatformPosition,
  overviewNetPlatformRevenue,
  platformBorneCaseCost,
  roundMoney,
  UNFLAGGED_ADJUSTMENT_SQL,
  sanitizeCarrier,
  shippingClassLabels,
  storeNetPosition,
  stripeStatementGatewayFee,
  unpostedOpenObligations,
} from './accounting-reports.util';

type Col = {
  key: string;
  labelAr: string;
  labelEn: string;
  money?: boolean;
  link?: 'order' | 'store' | 'invoice';
};

type Card = {
  key: string;
  labelAr: string;
  labelEn: string;
  value: number | string;
  money?: boolean;
};

type Row = Record<string, string | number | null>;

type Section = {
  id: string;
  titleAr: string;
  titleEn: string;
  columns: Col[];
  rows: Row[];
};

type ReportPayload = {
  reportId: AccountingReportId;
  titleAr: string;
  titleEn: string;
  generatedAt: string;
  currency: 'AED';
  period: { start: string | null; end: string | null };
  filters: { storeId: string | null; carrier: string | null; status: string | null };
  notes: { ar: string; en: string }[];
  cards: Card[];
  columns: Col[];
  rows: Row[];
  sections: Section[];
  page: number;
  pageSize: number;
  total: number;
  truncated: boolean;
};

type QueryBag = Record<string, unknown>;

const EXCLUDED = ['CANCELLED', 'REFUNDED'] as const;

function fail(code: string): never {
  const messages: Record<string, string> = {
    UNKNOWN_REPORT: 'Unknown accounting report',
    STORE_REQUIRED: 'Select a store to open its statement',
    STORE_INVALID: 'Invalid store id',
    PERIOD_TOO_LONG: 'Period cannot exceed 366 days',
    PERIOD_ORDER: 'End date is before the start date',
    PERIOD_INVALID: 'Invalid date',
    STATUS_INVALID: 'Invalid status filter',
    FORMAT_INVALID: 'Use csv or xlsx. PDF is built in the browser.',
  };
  throw new BadRequestException(messages[code] || code);
}

function asText(value: unknown): string {
  return String(value ?? '').trim();
}

@Injectable()
export class AccountingReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly financialConfig: FinancialConfigService,
  ) {}

  async getReport(reportId: string, query: QueryBag, isExport = false): Promise<ReportPayload> {
    let id: AccountingReportId;
    try {
      id = assertReportId(reportId);
    } catch (error) {
      fail((error as Error).message);
    }
    const parsed = this.parseQuery(query, isExport, id);
    switch (id) {
      case 'sales':
        return this.sales(parsed);
      case 'stores':
        return this.stores(parsed);
      case 'store-statement':
        return this.storeStatement(parsed);
      case 'commission':
        return this.commission(parsed);
      case 'stripe-fees':
        return this.stripeFees(parsed);
      case 'shipping':
        return this.shipping(parsed);
      case 'loyalty-referrals':
        return this.loyalty(parsed);
      case 'platform-profit':
        return this.profit(parsed);
      case 'returns-warranty':
        return this.returnsWarranty(parsed);
      default:
        fail('UNKNOWN_REPORT');
    }
  }

  async writeExport(reportId: string, query: QueryBag, format: string, res: Response): Promise<void> {
    const kind = String(format || '').toLowerCase();
    if (kind === 'pdf') fail('FORMAT_INVALID');
    if (kind !== 'csv' && kind !== 'xlsx') fail('FORMAT_INVALID');
    const report = await this.getReport(reportId, query, true);
    const filename = `accounting-${report.reportId}-${report.generatedAt.slice(0, 10)}.${kind}`;
    if (kind === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send('\uFEFF' + this.toCsv(report, this.lang(query)));
      return;
    }
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'E-Tashleh Admin';
    this.fillWorkbook(workbook, report, this.lang(query));
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  }

  private parseQuery(query: QueryBag, isExport: boolean, reportId: AccountingReportId) {
    let storeId: string | null = null;
    try {
      storeId = assertStoreId(asText(query.storeId), reportId === 'store-statement');
    } catch (error) {
      fail((error as Error).message);
    }
    const from = asText(query.from || query.startDate);
    const to = asText(query.to || query.endDate);
    if (from && Number.isNaN(new Date(from).getTime())) fail('PERIOD_INVALID');
    if (to && Number.isNaN(new Date(to).getTime())) fail('PERIOD_INVALID');
    const periodRaw = asText(query.period);
    const period =
      periodRaw === 'monthly' || periodRaw === 'quarterly' || periodRaw === 'yearly'
        ? periodRaw
        : undefined;
    const range = buildAdminDateRange({
      startDate: from || undefined,
      endDate: to || undefined,
      period: !from && !to ? period : undefined,
    });
    try {
      assertPeriodWithinLimit(range.startDate, range.endDate);
    } catch (error) {
      fail((error as Error).message);
    }
    const carrier = sanitizeCarrier(query.carrier);
    const status = asText(query.status).toLowerCase() || null;
    this.assertStatus(reportId, status);
    const page = clampPage(query.page, isExport);
    return { reportId, storeId, range, carrier, status, ...page, isExport };
  }

  private assertStatus(reportId: AccountingReportId, status: string | null) {
    if (!status) return;
    const allowed: Record<AccountingReportId, string[]> = {
      sales: ['success', 'refunded', 'cancelled'],
      stores: ['success'],
      'store-statement': ['success', 'refunded', 'cancelled'],
      commission: ['success', 'adjusted'],
      'stripe-fees': ['success', 'refunded'],
      shipping: ['collected', 'obligation'],
      'loyalty-referrals': ['loyalty', 'referral'],
      'platform-profit': [],
      'returns-warranty': ['open', 'closed', 'warranty'],
    };
    if (!allowed[reportId].includes(status)) fail('STATUS_INVALID');
  }

  private envelope(
    parsed: ReturnType<AccountingReportsService['parseQuery']>,
    titleAr: string,
    titleEn: string,
    body: Omit<ReportPayload, 'reportId' | 'titleAr' | 'titleEn' | 'generatedAt' | 'currency' | 'period' | 'filters' | 'page' | 'pageSize'>,
  ): ReportPayload {
    return {
      reportId: parsed.reportId,
      titleAr,
      titleEn,
      generatedAt: new Date().toISOString(),
      currency: 'AED',
      period: {
        start: parsed.range.startDate ? parsed.range.startDate.toISOString() : null,
        end: parsed.range.endDate ? parsed.range.endDate.toISOString() : null,
      },
      filters: {
        storeId: parsed.storeId,
        carrier: parsed.carrier.value,
        status: parsed.status,
      },
      page: parsed.page,
      pageSize: parsed.pageSize,
      ...body,
    };
  }

  private paidRange(range: AdminDateRange): Prisma.PaymentTransactionWhereInput {
    const dateFilter = buildPaymentDateFilter(range);
    if (!dateFilter) return {};
    return { OR: [{ paidAt: dateFilter }, { paidAt: null, createdAt: dateFilter }] };
  }

  private grossWhere(range: AdminDateRange, storeId: string | null): Prisma.PaymentTransactionWhereInput {
    return {
      status: 'SUCCESS',
      order: { status: { notIn: [...EXCLUDED] } },
      ...this.paidRange(range),
      ...(storeId ? { offer: { storeId } } : {}),
    };
  }

  private async sales(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<ReportPayload> {
    const gross = this.grossWhere(parsed.range, parsed.storeId);
    const storeOffer = parsed.storeId ? { offer: { storeId: parsed.storeId } } : {};
    const [grossAgg, cancelledAgg, byStore, fullRefundsAgg, partialRefundsAgg] = await Promise.all([
      this.prisma.paymentTransaction.aggregate({
        where: gross,
        _sum: { totalAmount: true, unitPrice: true, refundedAmount: true, shippingCost: true, commission: true, gatewayFee: true },
        _count: { id: true },
      }),
      this.prisma.paymentTransaction.aggregate({
        where: {
          ...this.paidRange(parsed.range),
          ...storeOffer,
          order: { status: 'CANCELLED' },
        },
        _sum: { totalAmount: true },
        _count: { id: true },
      }),
      this.storeDistribution(parsed.range, parsed.storeId),
      this.prisma.paymentTransaction.aggregate({
        where: { status: 'REFUNDED', ...storeOffer, ...refundRecognizedWhere(parsed.range) },
        _sum: { refundedAmount: true },
      }),
      this.prisma.paymentTransaction.aggregate({
        where: { status: 'SUCCESS', refundedAmount: { gt: 0 }, ...storeOffer, ...refundRecognizedWhere(parsed.range) },
        _sum: { refundedAmount: true },
      }),
    ]);
    const distinct = await this.distinctSales(parsed.range, parsed.storeId);
    const grossSales = roundMoney(num(grossAgg._sum.totalAmount));
    const refundsInside = roundMoney(num(grossAgg._sum.refundedAmount));
    const totalRefunds = roundMoney(num(fullRefundsAgg._sum.refundedAmount) + num(partialRefundsAgg._sum.refundedAmount));
    const detailWhere = this.salesDetailWhere(parsed);
    const total = await this.prisma.paymentTransaction.count({ where: detailWhere });
    const pageRows = await this.prisma.paymentTransaction.findMany({
      where: detailWhere,
      orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
      skip: (parsed.page - 1) * parsed.pageSize,
      take: parsed.pageSize,
      select: this.paymentSelect(),
    });
    const columns = this.paymentColumns();
    return this.envelope(parsed, 'تقرير إجمالي المبيعات', 'Sales statement', {
      notes: [
        {
          ar: 'إجمالي المبيعات هو ما دفعه العميل (القطعة + الشحن + العمولة) للعمليات الناجحة خارج الطلبات الملغاة والمستردة بالكامل. قيمة القطع مستحقة للمتاجر وليست إيرادًا للمنصة.',
          en: 'Gross sales are what the customer paid (part + shipping + commission) on successful payments, excluding cancelled and fully refunded orders. Part value is owed to stores and is not platform revenue.',
        },
      ],
      cards: [
        this.card('grossSales', 'إجمالي المبيعات', 'Gross sales', grossSales),
        this.card('storeCount', 'عدد المتاجر', 'Stores', distinct.stores, false),
        this.card('orderCount', 'عدد الطلبات', 'Orders', distinct.orders, false),
        this.card('parts', 'القطع المباعة', 'Parts sold', grossAgg._count.id, false),
        this.card('partsValue', 'قيمة القطع للمتاجر', 'Part value owed to stores', roundMoney(num(grossAgg._sum.unitPrice))),
        this.card('completed', 'المبيعات المكتملة', 'Completed sales', grossSales),
        this.card('cancelled', 'المبيعات الملغاة', 'Cancelled sales', roundMoney(num(cancelledAgg._sum.totalAmount))),
        this.card('totalRefunds', 'إجمالي المبالغ المستردة', 'Total refunds', totalRefunds),
        this.card('refundsInside', 'مسترد جزئي داخل المبيعات', 'Partial refunds inside sales', refundsInside),
        this.card('netSales', 'صافي المبيعات', 'Net sales', netSales(grossSales, refundsInside)),
        this.card('shipping', 'شحن داخل المبيعات', 'Shipping inside sales', roundMoney(num(grossAgg._sum.shippingCost))),
        this.card('commission', 'إجمالي عمولات المنصة', 'Platform commissions', roundMoney(num(grossAgg._sum.commission))),
        this.card('gateway', 'رسوم بوابة الدفع', 'Payment gateway fees', roundMoney(num(grossAgg._sum.gatewayFee))),
      ],
      columns,
      rows: pageRows.map((row) => this.paymentRow(row)),
      sections: [
        {
          id: 'by-store',
          titleAr: 'توزيع المبيعات حسب المتجر',
          titleEn: 'Sales by store',
          columns: [
            { key: 'storeName', labelAr: 'المتجر', labelEn: 'Store', link: 'store' },
            { key: 'orders', labelAr: 'الطلبات', labelEn: 'Orders' },
            { key: 'parts', labelAr: 'القطع', labelEn: 'Parts' },
            { key: 'totalAmount', labelAr: 'المبيعات', labelEn: 'Sales', money: true },
          ],
          rows: byStore,
        },
      ],
      total,
      truncated: parsed.isExport && total > EXPORT_ROW_CAP,
    });
  }

  private salesDetailWhere(parsed: ReturnType<AccountingReportsService['parseQuery']>): Prisma.PaymentTransactionWhereInput {
    const store = parsed.storeId ? { offer: { storeId: parsed.storeId } } : {};
    if (parsed.status === 'cancelled') {
      return { ...this.paidRange(parsed.range), ...store, order: { status: 'CANCELLED' } };
    }
    if (parsed.status === 'refunded') {
      return {
        ...store,
        refundedAmount: { gt: 0 },
        ...this.refundRange(parsed.range),
      };
    }
    return this.grossWhere(parsed.range, parsed.storeId);
  }

  private refundRange(range: AdminDateRange): Prisma.PaymentTransactionWhereInput {
    const dateFilter = buildPaymentDateFilter(range);
    if (!dateFilter) return {};
    return { OR: [{ refundedAt: dateFilter }, { refundedAt: null, createdAt: dateFilter }] };
  }

  private async distinctSales(range: AdminDateRange, storeId: string | null) {
    const dateSql = this.paymentDateSql(range);
    const storeSql = storeId ? Prisma.sql`AND o.store_id = ${storeId}::uuid` : Prisma.empty;
    const rows = await this.prisma.$queryRaw<Array<{ orders: number; stores: number }>>`
      SELECT COUNT(DISTINCT p.order_id)::int AS orders,
             COUNT(DISTINCT o.store_id)::int AS stores
      FROM payment_transactions p
      JOIN offers o ON o.id = p.offer_id
      JOIN orders ord ON ord.id = p.order_id
      WHERE p.status = 'SUCCESS'
        AND ord.status::text NOT IN ('CANCELLED', 'REFUNDED')
        ${dateSql}
        ${storeSql}
    `;
    return { orders: Number(rows[0]?.orders || 0), stores: Number(rows[0]?.stores || 0) };
  }

  private async storeDistribution(range: AdminDateRange, storeId: string | null): Promise<Row[]> {
    const dateSql = this.paymentDateSql(range);
    const storeSql = storeId ? Prisma.sql`AND o.store_id = ${storeId}::uuid` : Prisma.empty;
    const rows = await this.prisma.$queryRaw<
      Array<{ store_id: string; store_name: string; orders: number; parts: number; total_amount: unknown }>
    >`
      SELECT o.store_id, st.name AS store_name,
             COUNT(DISTINCT p.order_id)::int AS orders,
             COUNT(*)::int AS parts,
             COALESCE(SUM(p.total_amount), 0) AS total_amount
      FROM payment_transactions p
      JOIN offers o ON o.id = p.offer_id
      JOIN stores st ON st.id = o.store_id
      JOIN orders ord ON ord.id = p.order_id
      WHERE p.status = 'SUCCESS'
        AND ord.status::text NOT IN ('CANCELLED', 'REFUNDED')
        ${dateSql}
        ${storeSql}
      GROUP BY o.store_id, st.name
      ORDER BY SUM(p.total_amount) DESC
      LIMIT 100
    `;
    return rows.map((row) => ({
      storeId: row.store_id,
      storeName: row.store_name,
      orders: Number(row.orders || 0),
      parts: Number(row.parts || 0),
      totalAmount: roundMoney(num(row.total_amount)),
    }));
  }

  private async commissionByStore(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<Section> {
    const dateSql = this.paymentDateSql(parsed.range);
    const storeSql = parsed.storeId ? Prisma.sql`AND o.store_id = ${parsed.storeId}::uuid` : Prisma.empty;
    const rows = await this.prisma.$queryRaw<
      Array<{ store_id: string; store_name: string; commission: unknown; adjusted: unknown }>
    >`
      SELECT o.store_id, st.name AS store_name,
             COALESCE(SUM(p.commission), 0) AS commission,
             COALESCE(SUM(CASE WHEN p.refunded_amount > 0 THEN p.commission ELSE 0 END), 0) AS adjusted
      FROM payment_transactions p
      JOIN offers o ON o.id = p.offer_id
      JOIN stores st ON st.id = o.store_id
      JOIN orders ord ON ord.id = p.order_id
      WHERE p.status = 'SUCCESS'
        AND ord.status::text NOT IN ('CANCELLED', 'REFUNDED')
        ${dateSql}
        ${storeSql}
      GROUP BY o.store_id, st.name
      ORDER BY SUM(p.commission) DESC
      LIMIT 100
    `;
    return {
      id: 'by-store',
      titleAr: 'العمولة حسب المتجر',
      titleEn: 'Commission by store',
      columns: [
        { key: 'storeName', labelAr: 'المتجر', labelEn: 'Store', link: 'store' },
        { key: 'commission', labelAr: 'العمولة المخزّنة', labelEn: 'Stored commission', money: true },
        { key: 'adjusted', labelAr: 'على دفعات بها استرداد', labelEn: 'On refunded payments', money: true },
        { key: 'net', labelAr: 'صافي العمولة', labelEn: 'Net commission', money: true },
      ],
      rows: rows.map((row) => {
        const commission = roundMoney(num(row.commission));
        const adjusted = roundMoney(num(row.adjusted));
        return {
          storeId: row.store_id,
          storeName: row.store_name,
          commission,
          adjusted,
          net: netStoredCommission(commission, adjusted),
        };
      }),
    };
  }

  private paymentDateSql(range: AdminDateRange): Prisma.Sql {
    const start = range.startDate;
    const end = range.endDate;
    if (start && end) {
      return Prisma.sql`AND ((p.paid_at IS NOT NULL AND p.paid_at >= ${start} AND p.paid_at <= ${end}) OR (p.paid_at IS NULL AND p.created_at >= ${start} AND p.created_at <= ${end}))`;
    }
    if (start) {
      return Prisma.sql`AND ((p.paid_at IS NOT NULL AND p.paid_at >= ${start}) OR (p.paid_at IS NULL AND p.created_at >= ${start}))`;
    }
    if (end) {
      return Prisma.sql`AND ((p.paid_at IS NOT NULL AND p.paid_at <= ${end}) OR (p.paid_at IS NULL AND p.created_at <= ${end}))`;
    }
    return Prisma.empty;
  }

  private async stores(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<ReportPayload> {
    const limit = parsed.isExport ? Math.min(EXPORT_ROW_CAP, 200) : parsed.pageSize;
    const offset = parsed.isExport ? 0 : (parsed.page - 1) * parsed.pageSize;
    const dateSql = this.paymentDateSql(parsed.range);
    const storeSql = parsed.storeId ? Prisma.sql`AND o.store_id = ${parsed.storeId}::uuid` : Prisma.empty;
    const rows = await this.prisma.$queryRaw<
      Array<{
        store_id: string;
        store_name: string;
        orders: number;
        parts: number;
        total_amount: unknown;
        unit_price: unknown;
        commission: unknown;
        shipping_cost: unknown;
        refunded_amount: unknown;
      }>
    >`
      SELECT o.store_id, st.name AS store_name,
             COUNT(DISTINCT p.order_id)::int AS orders,
             COUNT(*)::int AS parts,
             COALESCE(SUM(p.total_amount), 0) AS total_amount,
             COALESCE(SUM(p.unit_price), 0) AS unit_price,
             COALESCE(SUM(p.commission), 0) AS commission,
             COALESCE(SUM(p.shipping_cost), 0) AS shipping_cost,
             COALESCE(SUM(p.refunded_amount), 0) AS refunded_amount
      FROM payment_transactions p
      JOIN offers o ON o.id = p.offer_id
      JOIN stores st ON st.id = o.store_id
      JOIN orders ord ON ord.id = p.order_id
      WHERE p.status = 'SUCCESS'
        AND ord.status::text NOT IN ('CANCELLED', 'REFUNDED')
        ${dateSql}
        ${storeSql}
      GROUP BY o.store_id, st.name
      ORDER BY SUM(p.total_amount) DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    const countRows = await this.prisma.$queryRaw<Array<{ total: number }>>`
      SELECT COUNT(*)::int AS total FROM (
        SELECT o.store_id
        FROM payment_transactions p
        JOIN offers o ON o.id = p.offer_id
        JOIN orders ord ON ord.id = p.order_id
        WHERE p.status = 'SUCCESS'
          AND ord.status::text NOT IN ('CANCELLED', 'REFUNDED')
          ${dateSql}
          ${storeSql}
        GROUP BY o.store_id
      ) grouped
    `;
    const ids = rows.map((row) => row.store_id);
    const merchantFees = await this.merchantFeesByStore(ids, parsed.range);
    const wallets = ids.length
      ? await this.prisma.store.findMany({
          where: { id: { in: ids } },
          select: { id: true, balance: true, pendingBalance: true, frozenBalance: true },
        })
      : [];
    const walletMap = new Map(wallets.map((store) => [store.id, store]));
    const withdrawals = await this.withdrawnByStore(ids, parsed.range);
    const obligations = await this.obligationsForStores(ids);
    const mapped: Row[] = rows.map((row) => {
      const wallet = walletMap.get(row.store_id);
      const available = roundMoney(num(wallet?.balance));
      const open = obligations.get(row.store_id) || { open: 0, unposted: 0 };
      return {
        storeId: row.store_id,
        storeName: row.store_name,
        orders: Number(row.orders || 0),
        parts: Number(row.parts || 0),
        totalAmount: roundMoney(num(row.total_amount)),
        unitPrice: roundMoney(num(row.unit_price)),
        commission: roundMoney(num(row.commission)),
        shippingCollected: roundMoney(num(row.shipping_cost)),
        refundedAmount: roundMoney(num(row.refunded_amount)),
        merchantFees: merchantFees.get(row.store_id)?.fees || 0,
        caseRefunds: merchantFees.get(row.store_id)?.refunds || 0,
        pendingBalance: roundMoney(num(wallet?.pendingBalance)),
        frozenBalance: roundMoney(num(wallet?.frozenBalance)),
        availableBalance: available,
        withdrawn: withdrawals.get(row.store_id) || 0,
        openObligations: open.open,
        netPosition: storeNetPosition(available, open.unposted),
      };
    });
    const total = Number(countRows[0]?.total || 0);
    return this.envelope(parsed, 'تقارير المتاجر', 'Store statements', {
      notes: [
        {
          ar: 'رصيد المتجر والمديونية أرقام حالية. المبيعات والعمولة والسحب داخل الفترة المحددة. الصافي = الرصيد المتاح − المديونية المفتوحة التي لم تُخصم من الرصيد بعد.',
          en: 'Wallet balances and open debts are current. Sales, commission, and withdrawals follow the selected period. Net position is available balance minus open debts that are not already posted to the balance.',
        },
      ],
      cards: [
        this.card('stores', 'عدد المتاجر في النتيجة', 'Stores in result', total, false),
        this.card('sales', 'مبيعات الصفحة', 'Sales on this page', roundMoney(mapped.reduce((s, row) => s + num(row.totalAmount), 0))),
      ],
      columns: [
        { key: 'storeName', labelAr: 'المتجر', labelEn: 'Store', link: 'store' },
        { key: 'orders', labelAr: 'الطلبات', labelEn: 'Orders' },
        { key: 'parts', labelAr: 'القطع', labelEn: 'Parts' },
        { key: 'totalAmount', labelAr: 'مبيعات المتجر', labelEn: 'Store sales', money: true },
        { key: 'unitPrice', labelAr: 'قيمة القطع', labelEn: 'Part value', money: true },
        { key: 'commission', labelAr: 'عمولة المنصة', labelEn: 'Platform commission', money: true },
        { key: 'shippingCollected', labelAr: 'شحن محصّل من العميل', labelEn: 'Shipping collected', money: true },
        { key: 'refundedAmount', labelAr: 'مسترد داخل المبيعات', labelEn: 'Refunded inside sales', money: true },
        { key: 'merchantFees', labelAr: 'رسوم يتحملها المتجر', labelEn: 'Fees borne by the store', money: true },
        { key: 'caseRefunds', labelAr: 'استرداد القضايا', labelEn: 'Case refunds', money: true },
        { key: 'pendingBalance', labelAr: 'محتجز', labelEn: 'Pending', money: true },
        { key: 'frozenBalance', labelAr: 'مجمّد', labelEn: 'Frozen', money: true },
        { key: 'availableBalance', labelAr: 'متاح', labelEn: 'Available', money: true },
        { key: 'withdrawn', labelAr: 'تم تحويله', labelEn: 'Withdrawn', money: true },
        { key: 'openObligations', labelAr: 'مديونية مفتوحة', labelEn: 'Open debt', money: true },
        { key: 'netPosition', labelAr: 'صافي المستحق', labelEn: 'Net position', money: true },
      ],
      rows: mapped,
      sections: [],
      total,
      truncated: parsed.isExport && total > limit,
    });
  }

  private async storeStatement(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<ReportPayload> {
    const storeId = parsed.storeId as string;
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: { id: true, name: true, balance: true, pendingBalance: true, frozenBalance: true },
    });
    if (!store) fail('STORE_INVALID');
    const sales = await this.sales({ ...parsed, reportId: 'sales', status: parsed.status === 'success' ? null : parsed.status });
    const ledger = await loadMerchantObligationsLedger(this.prisma, storeId);
    const unposted = unpostedOpenObligations(ledger.lines);
    const available = roundMoney(num(store.balance));
    const withdrawn = (await this.withdrawnByStore([storeId], parsed.range)).get(storeId) || 0;
    const salesCards = sales.cards;
    const pick = (key: string) => salesCards.find((card) => card.key === key)?.value ?? 0;
    const merchant = (await this.merchantFeesByStore([storeId], parsed.range)).get(storeId) || { fees: 0, refunds: 0 };
    return this.envelope(parsed, `كشف حساب ${store.name}`, `Statement · ${store.name}`, {
      notes: [
        {
          ar: 'هذا كشف المتجر من حركات الدفع والمحفظة والالتزامات الحالية. لا يُنشئ رصيدًا جديدًا.',
          en: 'This store statement is read from payments, the wallet, and current obligations. It does not create a new balance.',
        },
        ...sales.notes,
      ],
      cards: [
        this.card('storeSales', 'مبيعات المتجر', 'Store sales', num(pick('grossSales'))),
        this.card('orders', 'الطلبات', 'Orders', num(pick('orderCount')), false),
        this.card('parts', 'القطع', 'Parts', num(pick('parts')), false),
        this.card('partsValue', 'قيمة القطع', 'Part value', num(pick('partsValue'))),
        this.card('commission', 'عمولة المنصة', 'Platform commission', num(pick('commission'))),
        this.card('refunds', 'مسترد داخل المبيعات', 'Refunds inside sales', num(pick('refundsInside'))),
        this.card('caseRefunds', 'استرداد قضايا المتجر', 'Store case refunds', merchant.refunds),
        this.card('merchantFees', 'رسوم يتحملها المتجر', 'Fees borne by the store', merchant.fees),
        this.card('pending', 'محتجز حالي', 'Pending now', roundMoney(num(store.pendingBalance))),
        this.card('frozen', 'مجمّد حالي', 'Frozen now', roundMoney(num(store.frozenBalance))),
        this.card('available', 'متاح حالي', 'Available now', available),
        this.card('withdrawn', 'تم تحويله في الفترة', 'Withdrawn in period', withdrawn),
        this.card('openDebt', 'مديونية مفتوحة', 'Open debt', roundMoney(ledger.totalDue)),
        this.card('net', 'صافي المستحق', 'Net position', storeNetPosition(available, unposted)),
      ],
      columns: sales.columns,
      rows: sales.rows,
      sections: [
        {
          id: 'obligations',
          titleAr: 'المديونيات المفتوحة',
          titleEn: 'Open obligations',
          columns: [
            { key: 'createdAt', labelAr: 'التاريخ', labelEn: 'Date' },
            { key: 'description', labelAr: 'البيان', labelEn: 'Description' },
            { key: 'amount', labelAr: 'المبلغ', labelEn: 'Amount', money: true },
            { key: 'status', labelAr: 'الحالة', labelEn: 'Status' },
            { key: 'orderId', labelAr: 'الطلب', labelEn: 'Order', link: 'order' },
          ],
          rows: ledger.lines
            .filter((line) => line.status === 'OPEN')
            .slice(0, parsed.pageSize)
            .map((line) => ({
              createdAt: line.createdAt,
              description: line.descriptionAr,
              descriptionEn: line.descriptionEn,
              amount: line.amount,
              status: line.status,
              orderId: line.orderId || null,
              postedToBalance: line.postedToBalance ? 1 : 0,
            })),
        },
      ],
      total: sales.total,
      truncated: sales.truncated,
    });
  }

  private async commission(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<ReportPayload> {
    const config = await this.financialConfig.getConfig();
    const where = this.grossWhere(parsed.range, parsed.storeId);
    const adjustedWhere: Prisma.PaymentTransactionWhereInput = { ...where, refundedAmount: { gt: 0 } };
    const detailWhere = parsed.status === 'adjusted' ? adjustedWhere : where;
    const createdAt = buildPaymentDateFilter(parsed.range);
    const walletDate = createdAt ? { createdAt } : {};
    const storeOffer = parsed.storeId ? { offer: { storeId: parsed.storeId } } : {};
    const paymentStore = parsed.storeId ? { payment: { offer: { storeId: parsed.storeId } } } : {};
    const [allAgg, adjustedAgg, refundedCommissionAgg, loyaltyAgg, referralAgg, total, pageRows] = await Promise.all([
      this.prisma.paymentTransaction.aggregate({ where, _sum: { commission: true, gatewayFee: true } }),
      this.prisma.paymentTransaction.aggregate({ where: adjustedWhere, _sum: { commission: true } }),
      this.prisma.paymentTransaction.aggregate({
        where: { refundedAmount: { gt: 0 }, ...storeOffer, ...refundRecognizedWhere(parsed.range) },
        _sum: { commission: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: { role: 'CUSTOMER', type: 'CREDIT', transactionType: 'ORDER_PROFIT', ...walletDate, ...paymentStore },
        _sum: { amount: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: { type: 'CREDIT', transactionType: 'REFERRAL_PROFIT', ...walletDate, ...paymentStore },
        _sum: { amount: true },
      }),
      this.prisma.paymentTransaction.count({ where: detailWhere }),
      this.prisma.paymentTransaction.findMany({
        where: detailWhere,
        orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
        select: this.paymentSelect(),
      }),
    ]);
    const stored = roundMoney(num(allAgg._sum.commission));
    const adjusted = roundMoney(num(adjustedAgg._sum.commission));
    const refundedCommission = roundMoney(num(refundedCommissionAgg._sum.commission));
    const loyaltyPaid = roundMoney(num(loyaltyAgg._sum.amount));
    const referralPaid = roundMoney(num(referralAgg._sum.amount));
    const gateway = roundMoney(num(allAgg._sum.gatewayFee));
    const { sumPlatformReconciliations } = await import('./admin-financial.service');
    const manualPlatformAdjustment = parsed.storeId ? 0 : await sumPlatformReconciliations(this.prisma, parsed.range);
    const byStore = await this.commissionByStore(parsed);
    const profitInput = { storedCommission: stored, loyaltyPaid, referralPaid, gatewayFees: gateway, manualPlatformAdjustment };
    return this.envelope(parsed, 'تقرير عمولة المنصة', 'Platform commission', {
      notes: [
        {
          ar: `النسبة الحالية للعرض فقط: ${config.commissionRatePercent}% وبحد أدنى ${config.minCommissionAed} درهم. إجمالي العمولات ورسوم البوابة والربح الصافي هي نفس أرقام النظرة العامة لنفس الفترة. العمولة المستردة بالكامل تُحسب بتاريخ الاسترداد.`,
          en: `The current rate is for display only: ${config.commissionRatePercent}% with a minimum of ${config.minCommissionAed} AED. Commission, gateway fees, and net profit use the same figures as the overview for the same period. Fully refunded commission is dated on the refund.`,
        },
      ],
      cards: [
        this.card('rate', 'النسبة الحالية للعرض', 'Current rate (display)', config.commissionRatePercent, false),
        this.card('stored', 'إجمالي عمولات المنصة', 'Platform commissions', stored),
        this.card('refunded', 'إجمالي العمولات المستردة', 'Commission refunds', refundedCommission),
        this.card('adjusted', 'عمولة الاسترداد داخل المبيعات', 'Commission refunded inside sales', adjusted),
        this.card('loyaltyReferral', 'إجمالي مصروف الولاء والإحالة', 'Loyalty and referral expense', roundMoney(loyaltyPaid + referralPaid)),
        this.card('gateway', 'رسوم بوابة الدفع', 'Payment gateway fees', gateway),
        this.card('platformReconciliation', 'تسوية ربح المنصة', 'Platform profit reconciliation', manualPlatformAdjustment),
        this.card('netCommission', 'الربح الصافي الحقيقي', 'Net profit', overviewNetCommission(profitInput)),
        this.card('netRevenue', 'صافي إيرادات المنصة', 'Net platform revenue', overviewNetPlatformRevenue({ ...profitInput, commissionRefundsInSales: adjusted })),
      ],
      columns: this.paymentColumns(),
      rows: pageRows.map((row) => this.paymentRow(row)),
      sections: [byStore],
      total,
      truncated: parsed.isExport && total > EXPORT_ROW_CAP,
    });
  }

  private async stripeFees(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<ReportPayload> {
    const base: Prisma.PaymentTransactionWhereInput = {
      stripePaymentId: { not: null },
      ...this.paidRange(parsed.range),
      ...(parsed.storeId ? { offer: { storeId: parsed.storeId } } : {}),
      ...(parsed.status === 'refunded' ? { refundedAmount: { gt: 0 } } : { status: 'SUCCESS' }),
    };
    const successWhere: Prisma.PaymentTransactionWhereInput = {
      stripePaymentId: { not: null },
      status: 'SUCCESS',
      ...this.paidRange(parsed.range),
      ...(parsed.storeId ? { offer: { storeId: parsed.storeId } } : {}),
    };
    const createdAt = buildPaymentDateFilter(parsed.range);
    const [agg, keptAgg, refundedFeeAgg, overviewGatewayAgg, adjudicationAgg, total, pageRows] = await Promise.all([
      this.prisma.paymentTransaction.aggregate({
        where: { ...successWhere },
        _sum: { totalAmount: true, gatewayFee: true, refundedAmount: true },
      }),
      this.prisma.paymentTransaction.aggregate({
        where: { ...successWhere, refundedAmount: { lte: 0 } },
        _sum: { gatewayFee: true },
      }),
      this.prisma.paymentTransaction.aggregate({
        where: { ...successWhere, refundedAmount: { gt: 0 } },
        _sum: { gatewayFee: true },
      }),
      this.prisma.paymentTransaction.aggregate({
        where: this.grossWhere(parsed.range, parsed.storeId),
        _sum: { gatewayFee: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: {
          role: 'ADMIN',
          type: 'CREDIT',
          transactionType: 'PLATFORM_FEE_RETENTION',
          ...(createdAt ? { createdAt } : {}),
          ...(parsed.storeId ? { payment: { offer: { storeId: parsed.storeId } } } : {}),
        },
        _sum: { amount: true },
      }),
      this.prisma.paymentTransaction.count({ where: base }),
      this.prisma.paymentTransaction.findMany({
        where: base,
        orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
        select: this.paymentSelect(),
      }),
    ]);
    const gateway = roundMoney(num(agg._sum.gatewayFee));
    const paymentGateway = roundMoney(num(overviewGatewayAgg._sum.gatewayFee));
    const adjudication = roundMoney(num(adjudicationAgg._sum.amount));
    const paid = roundMoney(num(agg._sum.totalAmount));
    const refunded = roundMoney(num(agg._sum.refundedAmount));
    return this.envelope(parsed, 'تقرير رسوم Stripe', 'Stripe fee statement', {
      notes: [
        {
          ar: 'الرسوم المعروضة محسوبة من إعدادات المنصة ومخزّنة على الدفعة. لم تُقرأ رسوم Stripe الفعلية من العملية. صافي المدفوعات هو ما دفعه العميل ناقص ما استُرد له، من غير خصم رسم البوابة مرة ثانية. رسوم الاسترداد نسبة منفصلة، وقيمتها المقروءة من Stripe غير متاحة فتظهر 0.',
          en: 'Fees shown are the gateway amount stored from platform settings. Stripe has not been read for the actual balance-transaction fee. Payments left after customer refunds do not subtract the gateway fee again. The refund-processing percent is separate, and the amount read from Stripe is unavailable, so that line is 0.',
        },
      ],
      cards: [
        this.card('paymentGateway', 'رسوم بوابة الدفع', 'Payment gateway fees', paymentGateway),
        this.card('gatewayFees', 'رسوم البوابة', 'Gateway fees', roundMoney(paymentGateway + adjudication)),
        this.card('adjudication', 'رسوم الحكم والاسترداد المحتجزة', 'Held adjudication fees', adjudication),
        this.card('paid', 'مدفوعات عبر Stripe', 'Stripe payments', paid),
        this.card('gateway', 'رسوم عمليات Stripe المخزّنة', 'Stored Stripe-linked fee', stripeStatementGatewayFee(gateway, 0)),
        this.card('gatewayKept', 'رسوم مخزّنة غير مرتبطة باسترداد', 'Stored fee with no refund', roundMoney(num(keptAgg._sum.gatewayFee))),
        this.card('gatewayOnRefund', 'رسوم مخزّنة على دفعات بها استرداد', 'Stored fee on refunded payments', roundMoney(num(refundedFeeAgg._sum.gatewayFee))),
        this.card('actual', 'رسوم Stripe المقروءة من العملية', 'Stripe fee read from the charge', 0),
        this.card('stripeRefundFee', 'رسوم استرداد Stripe', 'Stripe refund fee', 0),
        this.card('refunded', 'مسترد للعملاء', 'Refunded to customers', refunded),
        this.card('booksNet', 'صافي المدفوعات بعد استرداد العملاء', 'Payments left after customer refunds', roundMoney(paid - refunded)),
      ],
      columns: [
        ...this.paymentColumns(),
        { key: 'stripeBalanceTxnId', labelAr: 'معرّف عملية Stripe', labelEn: 'Stripe balance transaction' },
        { key: 'feeSource', labelAr: 'مصدر الرسم', labelEn: 'Fee source' },
      ],
      rows: pageRows.map((row) => ({
        ...this.paymentRow(row),
        stripeBalanceTxnId: row.stripeBalanceTxnId || '',
        feeSource: 'CALCULATED_NOT_READ_FROM_STRIPE',
      })),
      sections: [],
      total,
      truncated: parsed.isExport && total > EXPORT_ROW_CAP,
    });
  }

  private async shipping(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<ReportPayload> {
    const carrierWhere = this.carrierWhere(parsed.carrier);
    const collectedWhere: Prisma.PaymentTransactionWhereInput = {
      ...this.grossWhere(parsed.range, parsed.storeId),
      shippingCost: { gt: 0 },
      ...carrierWhere,
    };
    const showCollected = parsed.status !== 'obligation';
    const [agg, total, pageRows] = await Promise.all([
      this.prisma.paymentTransaction.aggregate({ where: collectedWhere, _sum: { shippingCost: true } }),
      showCollected
        ? this.prisma.paymentTransaction.count({ where: collectedWhere })
        : Promise.resolve(0),
      showCollected
        ? this.prisma.paymentTransaction.findMany({
            where: collectedWhere,
            orderBy: [{ paidAt: 'desc' }],
            skip: (parsed.page - 1) * parsed.pageSize,
            take: parsed.pageSize,
            select: this.shippingSelect(),
          })
        : Promise.resolve([]),
    ]);
    const obligations = await this.obligationSection(parsed);
    const returnShipping = await this.returnShippingTotal(parsed);
    const collectedRows = (pageRows as ShippingPayment[]).map((row) => this.shippingRow(row));
    return this.envelope(parsed, 'تقرير الشحن', 'Shipping statement', {
      notes: [
        {
          ar: 'بطاقة «رسوم الشحن المستحقة لشركة الشحن» هي نفس رقم النظرة العامة لهذه الفترة: شحن الطلبات غير الملغاة زائد شحن التزامات شركة الشحن. لا تضيقها تصفية الشركة أو المتجر. المبلغ المحصّل من العميل سطر منفصل وليس دينًا جديدًا.',
          en: 'The card “Shipping owed to the carrier” is the same overview figure for this period: shipping on non-cancelled orders plus shipping on carrier obligations. A carrier or store filter does not narrow it. Amount collected from the customer is a separate line and is not a new payable.',
        },
      ],
      cards: [
        this.card('overviewShipping', 'رسوم الشحن المستحقة لشركة الشحن', 'Shipping owed to the carrier', await this.overviewShipping(parsed)),
        this.card('collected', 'محصّل من العميل', 'Collected from customer', roundMoney(num(agg._sum.shippingCost))),
        this.card('obligationOriginal', 'أصل التزام الشركة', 'Carrier obligation original', obligations.original),
        this.card('obligationSettled', 'مسدد من الشركة', 'Settled by carrier', obligations.settled),
        this.card('obligationRemaining', 'متبقي على الشركة', 'Remaining from carrier', obligations.remaining),
        this.card('returnShipping', 'شحن الإرجاع والاستبدال', 'Return and exchange shipping', returnShipping),
      ],
      columns: [
        { key: 'orderNumber', labelAr: 'رقم الطلب', labelEn: 'Order', link: 'order' },
        { key: 'carrierName', labelAr: 'شركة الشحن', labelEn: 'Carrier' },
        { key: 'waybillNumber', labelAr: 'البوليصة', labelEn: 'Waybill' },
        { key: 'shippingClass', labelAr: 'نوع الشحن', labelEn: 'Shipping class' },
        { key: 'collectedFromCustomer', labelAr: 'محصّل من العميل', labelEn: 'Collected from customer', money: true },
        { key: 'bearer', labelAr: 'طرف الشحن الصادر', labelEn: 'Outbound freight bearer' },
      ],
      rows: collectedRows,
      sections: [obligations.section],
      total: showCollected ? total : obligations.section.rows.length,
      truncated: parsed.isExport && total > EXPORT_ROW_CAP,
    });
  }

  private async loyalty(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<ReportPayload> {
    const createdAt = buildPaymentDateFilter(parsed.range);
    const loyaltyBase = { role: 'CUSTOMER' as const, ...(createdAt ? { createdAt } : {}) };
    const referralBase = createdAt ? { createdAt } : {};
    const [loyaltyCredit, loyaltyDebit, referralCredit, referralDebit, points, loyaltyRows, referralRows] = await Promise.all([
      this.prisma.walletTransaction.aggregate({
        where: { ...loyaltyBase, type: 'CREDIT', transactionType: 'ORDER_PROFIT' },
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: { ...loyaltyBase, type: 'DEBIT', transactionType: 'ORDER_PROFIT' },
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: { ...referralBase, type: 'CREDIT', transactionType: 'REFERRAL_PROFIT' },
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: { ...referralBase, type: 'DEBIT', transactionType: 'REFERRAL_PROFIT' },
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.user.aggregate({ _sum: { loyaltyPoints: true } }),
      parsed.status === 'referral'
        ? Promise.resolve([])
        : this.prisma.walletTransaction.findMany({
        where: { ...loyaltyBase, transactionType: 'ORDER_PROFIT' },
        orderBy: { createdAt: 'desc' },
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
        select: { id: true, type: true, amount: true, createdAt: true, description: true, metadata: true },
      }),
      parsed.status === 'loyalty'
        ? Promise.resolve([])
        : this.prisma.walletTransaction.findMany({
        where: { ...referralBase, transactionType: 'REFERRAL_PROFIT' },
        orderBy: { createdAt: 'desc' },
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
        select: { id: true, type: true, amount: true, createdAt: true, description: true, metadata: true },
      }),
    ]);
    const loyaltyTotal =
      parsed.status === 'referral'
        ? referralCredit._count.id + referralDebit._count.id
        : loyaltyCredit._count.id + loyaltyDebit._count.id;
    const mapRow = (row: { id: string; type: string; amount: unknown; createdAt: Date; description: string | null; metadata: unknown }): Row => {
      const meta = (row.metadata || {}) as { orderId?: string };
      return {
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        direction: row.type,
        amount: roundMoney(num(row.amount)),
        description: row.description || '',
        orderId: meta.orderId || null,
      };
    };
    const columns: Col[] = [
      { key: 'createdAt', labelAr: 'التاريخ', labelEn: 'Date' },
      { key: 'direction', labelAr: 'الحركة', labelEn: 'Direction' },
      { key: 'amount', labelAr: 'القيمة', labelEn: 'Amount', money: true },
      { key: 'description', labelAr: 'البيان', labelEn: 'Description' },
      { key: 'orderId', labelAr: 'الطلب', labelEn: 'Order', link: 'order' },
    ];
    return this.envelope(parsed, 'نقاط الولاء والإحالات', 'Loyalty and referrals', {
      notes: [
        {
          ar: 'النقاط رصيد عددي حالي بلا سعر درهم. القيمة المالية هي كاش باك الولاء ومكافأة الإحالة المسجّلان في المحفظة. لا توجد حالة معلّقة مخزّنة.',
          en: 'Points are a current count with no dirham rate. The money is loyalty cashback and referral rewards already posted to the wallet. There is no stored pending status.',
        },
      ],
      cards: [
        this.card('loyaltyGranted', 'كاش باك الولاء المدفوع', 'Loyalty cashback paid', roundMoney(num(loyaltyCredit._sum.amount))),
        this.card('loyaltyCount', 'حركات الولاء الدائنة', 'Loyalty credits', loyaltyCredit._count.id, false),
        this.card('loyaltyReversed', 'ولاء ملغى', 'Loyalty reversed', roundMoney(num(loyaltyDebit._sum.amount))),
        this.card('points', 'النقاط القائمة (بلا درهم)', 'Outstanding points (no AED value)', Number(points._sum.loyaltyPoints || 0), false),
        this.card('referrals', 'إحالات ناجحة', 'Successful referrals', referralCredit._count.id, false),
        this.card('referralPaid', 'مدفوعات الإحالات', 'Referral payouts', roundMoney(num(referralCredit._sum.amount))),
        this.card('loyaltyReferral', 'إجمالي مصروف الولاء والإحالة', 'Loyalty and referral expense', roundMoney(num(loyaltyCredit._sum.amount) + num(referralCredit._sum.amount))),
        this.card('referralReversed', 'إحالات ملغاة', 'Referrals reversed', roundMoney(num(referralDebit._sum.amount))),
      ],
      columns,
      rows: loyaltyRows.map(mapRow),
      sections: [
        {
          id: 'referrals',
          titleAr: 'الإحالات',
          titleEn: 'Referrals',
          columns,
          rows: referralRows.map(mapRow),
        },
      ],
      total: loyaltyTotal,
      truncated: false,
    });
  }

  private async profit(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<ReportPayload> {
    const gross = this.grossWhere(parsed.range, parsed.storeId);
    const createdAt = buildPaymentDateFilter(parsed.range);
    const walletDate = createdAt ? { createdAt } : {};
    const paymentStore = parsed.storeId ? { payment: { offer: { storeId: parsed.storeId } } } : {};
    const [commissionAgg, adjustedAgg, loyaltyCredit, loyaltyDebit, referralCredit, merchantFees, carrierCollected, manualRows, returnRows, disputeRows] = await Promise.all([
      this.prisma.paymentTransaction.aggregate({ where: gross, _sum: { commission: true, gatewayFee: true, shippingCost: true } }),
      this.prisma.paymentTransaction.aggregate({
        where: { ...gross, refundedAmount: { gt: 0 } },
        _sum: { commission: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: { role: 'CUSTOMER', type: 'CREDIT', transactionType: 'ORDER_PROFIT', ...walletDate, ...paymentStore },
        _sum: { amount: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: { role: 'CUSTOMER', type: 'DEBIT', transactionType: 'ORDER_PROFIT', ...walletDate, ...paymentStore },
        _sum: { amount: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: { type: 'CREDIT', transactionType: 'REFERRAL_PROFIT', ...walletDate, ...paymentStore },
        _sum: { amount: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: {
          role: 'VENDOR',
          type: 'DEBIT',
          transactionType: { in: ['ADJUDICATION_FEE', 'SHIPPING_FEE', 'PENALTY'] },
          ...walletDate,
          ...paymentStore,
        },
        _sum: { amount: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: {
          role: 'SHIPPING_COMPANY',
          type: 'DEBIT',
          transactionType: 'SHIPPING_COMPANY_SETTLEMENT',
          ...walletDate,
          ...paymentStore,
        },
        _sum: { amount: true },
      }),
      this.prisma.$queryRaw<Array<{ total: unknown }>>`
        SELECT COALESCE(SUM(amount), 0) AS total
        FROM financial_adjustments
        WHERE ${Prisma.raw(UNFLAGGED_ADJUSTMENT_SQL)}
        ${parsed.storeId ? Prisma.sql`AND target_store_id = ${parsed.storeId}::uuid` : Prisma.empty}
        ${createdAt?.gte ? Prisma.sql`AND created_at >= ${createdAt.gte}` : Prisma.empty}
        ${createdAt?.lte ? Prisma.sql`AND created_at <= ${createdAt.lte}` : Prisma.empty}
      `,
      this.prisma.returnRequest.findMany({
        where: { ...(createdAt ? { createdAt } : {}), ...(parsed.storeId ? { storeId: parsed.storeId } : {}) },
        select: this.caseFeeSelect(),
      }),
      this.prisma.dispute.findMany({
        where: { ...(createdAt ? { createdAt } : {}), ...(parsed.storeId ? { storeId: parsed.storeId } : {}) },
        select: this.caseFeeSelect(),
      }),
    ]);
    const stored = roundMoney(num(commissionAgg._sum.commission));
    const adjusted = roundMoney(num(adjustedAgg._sum.commission));
    const gateway = roundMoney(num(commissionAgg._sum.gatewayFee));
    const shippingOnSales = roundMoney(num(commissionAgg._sum.shippingCost));
    const loyaltyPaid = roundMoney(num(loyaltyCredit._sum.amount));
    const loyaltyReversed = roundMoney(num(loyaltyDebit._sum.amount));
    const referralPaid = roundMoney(num(referralCredit._sum.amount));
    const merchantFeeIncome = roundMoney(num(merchantFees._sum.amount));
    const carrierPaid = roundMoney(num(carrierCollected._sum.amount));
    const platformReturnCosts = roundMoney(
      [...returnRows, ...disputeRows].reduce((sum, row) => sum + platformBorneCaseCost(this.caseInput(row)), 0),
    );
    const manual = roundMoney(num(manualRows[0]?.total));
    const { sumPlatformReconciliations } = await import('./admin-financial.service');
    const manualPlatformAdjustment = parsed.storeId ? 0 : await sumPlatformReconciliations(this.prisma, parsed.range);
    const shared = { storedCommission: stored, loyaltyPaid, referralPaid, gatewayFees: gateway };
    const net = overviewNetPlatformPosition({
      ...shared,
      shippingOnSales,
      merchantFeeIncome,
      carrierCollected: carrierPaid,
      loyaltyReversed,
      manualPlatformAdjustment,
    });
    const netRevenue = overviewNetPlatformRevenue({ ...shared, commissionRefundsInSales: adjusted, manualPlatformAdjustment });
    const lines: Array<{ key: string; labelAr: string; labelEn: string; amount: number; treatmentAr: string; treatmentEn: string }> = [
      { key: 'commission', labelAr: 'إجمالي عمولات المنصة', labelEn: 'Platform commissions', amount: stored, treatmentAr: 'يُضاف', treatmentEn: 'Added' },
      { key: 'loyalty', labelAr: 'كاش باك الولاء المدفوع', labelEn: 'Loyalty cashback paid', amount: loyaltyPaid, treatmentAr: 'يُخصم', treatmentEn: 'Subtracted' },
      { key: 'referral', labelAr: 'مدفوعات الإحالات', labelEn: 'Referral payouts', amount: referralPaid, treatmentAr: 'يُخصم', treatmentEn: 'Subtracted' },
      { key: 'gateway', labelAr: 'رسوم بوابة الدفع', labelEn: 'Payment gateway fees', amount: gateway, treatmentAr: 'تُخصم مرة واحدة', treatmentEn: 'Subtracted once' },
      { key: 'shipping', labelAr: 'شحن الدفعات الباقية', labelEn: 'Shipping on remaining payments', amount: shippingOnSales, treatmentAr: 'يُضاف كما في النظرة العامة', treatmentEn: 'Added, same as the overview' },
      { key: 'merchantFees', labelAr: 'رسوم محصّلة من التاجر', labelEn: 'Fees collected from the merchant', amount: merchantFeeIncome, treatmentAr: 'يُضاف', treatmentEn: 'Added' },
      { key: 'carrier', labelAr: 'ما سددته شركة الشحن', labelEn: 'Collected from the carrier', amount: carrierPaid, treatmentAr: 'يُضاف', treatmentEn: 'Added' },
      { key: 'loyaltyReversed', labelAr: 'ولاء رجع للمنصة', labelEn: 'Loyalty returned to the platform', amount: loyaltyReversed, treatmentAr: 'يُضاف', treatmentEn: 'Added' },
      { key: 'platformReconciliation', labelAr: 'تسوية ربح المنصة', labelEn: 'Platform profit reconciliation', amount: manualPlatformAdjustment, treatmentAr: 'داخل صافي الربح', treatmentEn: 'Included in platform net profit' },
      { key: 'net', labelAr: 'صافي ربح المنصة', labelEn: 'Platform net profit', amount: net, treatmentAr: 'نفس بطاقة النظرة العامة', treatmentEn: 'Same as the overview card' },
      { key: 'adjusted', labelAr: 'عمولة الاسترداد داخل المبيعات', labelEn: 'Commission refunded inside sales', amount: adjusted, treatmentAr: 'تُخصم من صافي الإيرادات فقط', treatmentEn: 'Subtracted from net revenue only' },
      { key: 'netRevenue', labelAr: 'صافي إيرادات المنصة', labelEn: 'Net platform revenue', amount: netRevenue, treatmentAr: 'تشمل التسوية ولا تشمل الشحن', treatmentEn: 'Includes the reconciliation, not shipping' },
      { key: 'returns', labelAr: 'إرجاع وضمان تتحمله المنصة', labelEn: 'Returns and warranty borne by the platform', amount: platformReturnCosts, treatmentAr: 'خارج الرقمين — تفاصيل الإرجاع', treatmentEn: 'Outside both figures — see returns' },
      { key: 'subscription', labelAr: 'اشتراك المتاجر', labelEn: 'Store subscriptions', amount: 0, treatmentAr: 'غير مفعّل', treatmentEn: 'Not enabled' },
      { key: 'manual', labelAr: 'تسويات يدوية', labelEn: 'Manual adjustments', amount: manual, treatmentAr: 'عرض فقط', treatmentEn: 'Display only' },
    ];
    return this.envelope(parsed, 'صافي ربح المنصة', 'Platform net profit', {
      notes: [
        {
          ar: 'صافي ربح المنصة هنا هو نفس بطاقة النظرة العامة لنفس الفترة: العمولة ناقص الولاء والإحالة ورسوم البوابة، ثم يُضاف شحن الدفعات الباقية ورسوم التاجر وما سددته شركة الشحن والولاء الراجع وتسوية ربح المنصة. سعر القطعة غير داخل الرقم. صافي إيرادات المنصة والربح الصافي الحقيقي يشملان التسوية ولا يشملان الشحن. إضافة قيد تزيد الرقم، وقيد عكسي أو حذف الصف ينقصه.',
          en: 'Platform net profit here is the same overview card for the same period: commission minus loyalty, referrals, and the gateway fee, plus shipping on the remaining payments, merchant fees, carrier collections, loyalty that came back, and the platform profit reconciliation. The part price is not inside the figure. Net platform revenue and real net profit include the reconciliation and do not include shipping. A new entry raises the figure, and a reversing entry or a deleted row lowers it.',
        },
      ],
      cards: [
        this.card('net', 'صافي ربح المنصة', 'Platform net profit', net),
        this.card('platformReconciliation', 'تسوية ربح المنصة', 'Platform profit reconciliation', manualPlatformAdjustment),
        this.card('netRevenue', 'صافي إيرادات المنصة', 'Net platform revenue', netRevenue),
        this.card('netCommission', 'الربح الصافي الحقيقي', 'Net profit', overviewNetCommission({ ...shared, manualPlatformAdjustment })),
      ],
      columns: [
        { key: 'labelAr', labelAr: 'البند', labelEn: 'Line' },
        { key: 'amount', labelAr: 'المبلغ', labelEn: 'Amount', money: true },
        { key: 'treatmentAr', labelAr: 'المعالجة', labelEn: 'Treatment' },
      ],
      rows: lines.map((line) => ({
        key: line.key,
        labelAr: line.labelAr,
        labelEn: line.labelEn,
        amount: line.amount,
        treatmentAr: line.treatmentAr,
        treatmentEn: line.treatmentEn,
      })),
      sections: [],
      total: lines.length,
      truncated: false,
    });
  }

  private async returnsWarranty(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<ReportPayload> {
    const createdAt = buildPaymentDateFilter(parsed.range);
    const dateWhere = createdAt ? { createdAt } : {};
    const storeWhere = parsed.storeId ? { storeId: parsed.storeId } : {};
    const warrantyWhere =
      parsed.status === 'warranty'
        ? { OR: [{ returnType: 'EXCHANGE' }, { faultParty: 'WARRANTY' }] }
        : {};
    const closedWhere =
      parsed.status === 'closed'
        ? { verdictIssuedAt: { not: null } }
        : parsed.status === 'open'
          ? { verdictIssuedAt: null }
          : {};
    const where = { ...dateWhere, ...storeWhere, ...warrantyWhere, ...closedWhere };
    const disputeWarranty =
      parsed.status === 'warranty' ? { faultParty: 'WARRANTY' } : {};
    const window = parsed.page * parsed.pageSize;
    const [returns, disputes] = await Promise.all([
      this.prisma.returnRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: window,
        select: { ...this.caseSelect(), returnType: true },
      }),
      this.prisma.dispute.findMany({
        where: { ...dateWhere, ...storeWhere, ...disputeWarranty, ...closedWhere },
        orderBy: { createdAt: 'desc' },
        take: window,
        select: this.caseSelect(),
      }),
    ]);
    const [returnCount, disputeCount] = await Promise.all([
      this.prisma.returnRequest.count({ where }),
      this.prisma.dispute.count({ where: { ...dateWhere, ...storeWhere, ...disputeWarranty, ...closedWhere } }),
    ]);
    const invoiceIds = [...returns, ...disputes]
      .map((row) => row.invoiceId)
      .filter((id): id is string => !!id);
    const invoices = invoiceIds.length
      ? await this.prisma.invoice.findMany({
          where: { id: { in: invoiceIds } },
          select: { id: true, invoiceNumber: true },
        })
      : [];
    const invoiceNumbers = new Map(invoices.map((invoice) => [invoice.id, invoice.invoiceNumber]));
    const rows = [
      ...returns.map((row) => this.caseRow(row, 'return')),
      ...disputes.map((row) => this.caseRow(row, 'dispute')),
    ]
      .map((row): Row => ({
        ...row,
        invoiceNumber: row.invoiceId ? invoiceNumbers.get(String(row.invoiceId)) || '' : '',
      }))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice((parsed.page - 1) * parsed.pageSize, parsed.page * parsed.pageSize);
    const customerRefunds = roundMoney(rows.reduce((sum, row) => sum + num(row.customerRefund), 0));
    const platform = roundMoney(rows.reduce((sum, row) => sum + num(row.platformBorne), 0));
    return this.envelope(parsed, 'الإرجاع والاسترداد والضمان', 'Returns, refunds, and warranty', {
      notes: [
        {
          ar: 'الضمان ليس جدولًا مستقلًا. يظهر عندما يكون نوع الإرجاع استبدالًا أو طرف الخطأ هو الضمان. رسم الاسترداد مستقل عن رسوم البوابة.',
          en: 'Warranty is not a separate table. A row is warranty when the return type is exchange or the fault party is warranty. The refund-processing fee is separate from the gateway fee.',
        },
      ],
      cards: [
        this.card('cases', 'الحالات', 'Cases', returnCount + disputeCount, false),
        this.card('customerRefunds', 'مسترد للعميل في هذه الصفحة', 'Refunded to customer on this page', customerRefunds),
        this.card('platform', 'تتحمله المنصة في هذه الصفحة', 'Borne by the platform on this page', platform),
      ],
      columns: [
        { key: 'source', labelAr: 'المصدر', labelEn: 'Source' },
        { key: 'orderNumber', labelAr: 'الطلب', labelEn: 'Order', link: 'order' },
        { key: 'partName', labelAr: 'القطعة', labelEn: 'Part' },
        { key: 'invoiceNumber', labelAr: 'فاتورة البيع', labelEn: 'Sale invoice', link: 'invoice' },
        { key: 'caseReference', labelAr: 'مرجع الحالة', labelEn: 'Case reference' },
        { key: 'reason', labelAr: 'السبب', labelEn: 'Reason' },
        { key: 'customerRefund', labelAr: 'المسترد للعميل', labelEn: 'Customer refund', money: true },
        { key: 'gatewayFeeAmount', labelAr: 'رسم البوابة', labelEn: 'Gateway fee', money: true },
        { key: 'refundFeeAmount', labelAr: 'رسم الاسترداد', labelEn: 'Refund fee', money: true },
        { key: 'outboundShipping', labelAr: 'شحن الذهاب', labelEn: 'Outbound shipping', money: true },
        { key: 'shippingRoundtrip', labelAr: 'شحن الإياب', labelEn: 'Return shipping', money: true },
        { key: 'feeBearer', labelAr: 'متحمل الرسوم', labelEn: 'Fee bearer' },
        { key: 'shippingPayee', labelAr: 'متحمل الشحن', labelEn: 'Shipping bearer' },
        { key: 'merchantDeducted', labelAr: 'خُصم على المتجر', labelEn: 'Charged to store', money: true },
        { key: 'merchantRemaining', labelAr: 'متبقي على المتجر', labelEn: 'Still due from store', money: true },
        { key: 'platformBorne', labelAr: 'تتحمله المنصة', labelEn: 'Borne by platform', money: true },
        { key: 'refundExecutionStatus', labelAr: 'حالة الاسترداد', labelEn: 'Refund status' },
        { key: 'warranty', labelAr: 'ضمان', labelEn: 'Warranty' },
        { key: 'closedAt', labelAr: 'تاريخ الإغلاق', labelEn: 'Closed at' },
      ],
      rows,
      sections: [],
      total: returnCount + disputeCount,
      truncated: parsed.isExport && returnCount + disputeCount > parsed.pageSize,
    });
  }

  private async withdrawnByStore(storeIds: string[], range: AdminDateRange): Promise<Map<string, number>> {
    if (!storeIds.length) return new Map();
    const dateFilter = buildPaymentDateFilter(range);
    const rows = await this.prisma.withdrawalRequest.groupBy({
      by: ['storeId'],
      where: {
        storeId: { in: storeIds },
        status: { in: ['COMPLETED', 'TRANSFERRED'] },
        ...(dateFilter
          ? { OR: [{ completedAt: dateFilter }, { completedAt: null, createdAt: dateFilter }] }
          : {}),
      },
      _sum: { amount: true },
    });
    return new Map(rows.map((row) => [String(row.storeId), roundMoney(num(row._sum.amount))]));
  }

  private async merchantFeesByStore(
    storeIds: string[],
    range: AdminDateRange,
  ): Promise<Map<string, { fees: number; refunds: number }>> {
    const map = new Map<string, { fees: number; refunds: number }>();
    if (!storeIds.length) return map;
    const createdAt = buildPaymentDateFilter(range);
    const where = { storeId: { in: storeIds }, ...(createdAt ? { createdAt } : {}) };
    const select = {
      storeId: true,
      gatewayFeeAmount: true,
      refundFeeAmount: true,
      shippingRoundtrip: true,
      feeBearer: true,
      shippingPayee: true,
      finalCustomerRefundAmount: true,
    } as const;
    const [returns, disputes] = await Promise.all([
      this.prisma.returnRequest.findMany({ where, select }),
      this.prisma.dispute.findMany({ where, select }),
    ]);
    for (const row of [...returns, ...disputes]) {
      const current = map.get(row.storeId) || { fees: 0, refunds: 0 };
      const split = casePartyAmounts({
        gatewayFeeAmount: num(row.gatewayFeeAmount),
        refundFeeAmount: num(row.refundFeeAmount),
        shippingRoundtrip: num(row.shippingRoundtrip),
        feeBearer: row.feeBearer,
        shippingPayee: row.shippingPayee,
        adjudicationFeeAmount: 0,
        adjudicationFeePayee: null,
        adjudicationFeePaymentStatus: null,
        shippingPaymentStatus: null,
      });
      current.fees = roundMoney(current.fees + split.merchantDeducted);
      current.refunds = roundMoney(current.refunds + num(row.finalCustomerRefundAmount));
      map.set(row.storeId, current);
    }
    return map;
  }

  private async overviewShipping(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<number> {
    const createdAt = buildPaymentDateFilter(parsed.range);
    const [outbound, obligations] = await Promise.all([
      this.prisma.paymentTransaction.aggregate({
        where: {
          status: 'SUCCESS',
          shippingCost: { gt: 0 },
          order: { status: { not: 'CANCELLED' } },
          ...this.paidRange(parsed.range),
        },
        _sum: { shippingCost: true },
      }),
      this.prisma.shippingCompanyObligation.aggregate({
        where: createdAt ? { createdAt } : {},
        _sum: { shippingAmount: true },
      }),
    ]);
    return roundMoney(num(outbound._sum.shippingCost) + num(obligations._sum.shippingAmount));
  }

  private async returnShippingTotal(parsed: ReturnType<AccountingReportsService['parseQuery']>): Promise<number> {
    const createdAt = buildPaymentDateFilter(parsed.range);
    const carrier = parsed.carrier;
    const where = {
      ...(createdAt ? { createdAt } : {}),
      ...(parsed.storeId ? { storeId: parsed.storeId } : {}),
      ...(carrier.mode === 'named'
        ? { order: { shipments: { some: { carrierName: { contains: carrier.value || '', mode: 'insensitive' as const } } } } }
        : {}),
      ...(carrier.mode === 'unspecified'
        ? { order: { shipments: { none: { AND: [{ carrierName: { not: null } }, { NOT: { carrierName: '' } }] } } } }
        : {}),
    };
    const [returns, disputes] = await Promise.all([
      this.prisma.returnRequest.aggregate({ where, _sum: { shippingRoundtrip: true } }),
      this.prisma.dispute.aggregate({ where, _sum: { shippingRoundtrip: true } }),
    ]);
    return roundMoney(num(returns._sum.shippingRoundtrip) + num(disputes._sum.shippingRoundtrip));
  }

  private async obligationsForStores(storeIds: string[]): Promise<Map<string, { open: number; unposted: number }>> {
    const map = new Map<string, { open: number; unposted: number }>();
    const queue = [...storeIds];
    const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
      while (queue.length) {
        const storeId = queue.shift();
        if (!storeId) return;
        const ledger = await loadMerchantObligationsLedger(this.prisma, storeId);
        map.set(storeId, {
          open: roundMoney(ledger.totalDue),
          unposted: unpostedOpenObligations(ledger.lines),
        });
      }
    });
    await Promise.all(workers);
    return map;
  }

  private async obligationSection(parsed: ReturnType<AccountingReportsService['parseQuery']>) {
    const createdAt = buildPaymentDateFilter(parsed.range);
    const rows = await this.prisma.shippingCompanyObligation.findMany({
      where: createdAt ? { createdAt } : {},
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const orderIds = [...new Set(rows.map((row) => row.orderId))];
    const shipments = orderIds.length
      ? await this.prisma.shipment.findMany({
          where: { orderId: { in: orderIds } },
          orderBy: { createdAt: 'desc' },
          select: { orderId: true, carrierName: true },
        })
      : [];
    const carrierByOrder = new Map<string, string>();
    for (const shipment of shipments) {
      if (!carrierByOrder.has(shipment.orderId)) carrierByOrder.set(shipment.orderId, shipment.carrierName || '');
    }
    const filtered = rows.filter((row) => {
      const name = carrierByOrder.get(row.orderId) || '';
      if (parsed.carrier.mode === 'any') return true;
      if (parsed.carrier.mode === 'unspecified') return !name.trim();
      return name.toLowerCase().includes(String(parsed.carrier.value || '').toLowerCase());
    });
    const section: Section = {
      id: 'carrier-obligations',
      titleAr: 'ما تستحقه المنصة على شركة الشحن',
      titleEn: 'What the carrier owes the platform',
      columns: [
        { key: 'orderNumber', labelAr: 'الطلب', labelEn: 'Order', link: 'order' },
        { key: 'carrierName', labelAr: 'الشركة', labelEn: 'Carrier' },
        { key: 'status', labelAr: 'الحالة', labelEn: 'Status' },
        { key: 'amountOriginal', labelAr: 'الأصل', labelEn: 'Original', money: true },
        { key: 'amountSettled', labelAr: 'المدفوع', labelEn: 'Settled', money: true },
        { key: 'amountRemaining', labelAr: 'المتبقي', labelEn: 'Remaining', money: true },
        { key: 'shippingAmount', labelAr: 'شحن داخل الالتزام', labelEn: 'Shipping inside obligation', money: true },
      ],
      rows: filtered.slice(0, parsed.pageSize).map((row) => {
        const carrier = carrierLabel(carrierByOrder.get(row.orderId));
        return {
          orderId: row.orderId,
          orderNumber: row.orderNumber || row.orderId,
          carrierName: carrier.ar,
          status: row.status,
          amountOriginal: roundMoney(num(row.amountOriginal)),
          amountSettled: roundMoney(num(row.amountSettled)),
          amountRemaining: roundMoney(num(row.amountRemaining)),
          shippingAmount: roundMoney(num(row.shippingAmount)),
        };
      }),
    };
    return {
      section,
      original: roundMoney(filtered.reduce((sum, row) => sum + num(row.amountOriginal), 0)),
      settled: roundMoney(filtered.reduce((sum, row) => sum + num(row.amountSettled), 0)),
      remaining: roundMoney(filtered.reduce((sum, row) => sum + num(row.amountRemaining), 0)),
    };
  }

  private carrierWhere(carrier: ReturnType<typeof sanitizeCarrier>): Prisma.PaymentTransactionWhereInput {
    if (carrier.mode === 'named') {
      return { order: { shipments: { some: { carrierName: { contains: carrier.value || '', mode: 'insensitive' } } } } };
    }
    if (carrier.mode === 'unspecified') {
      return {
        order: {
          shipments: { none: { AND: [{ carrierName: { not: null } }, { NOT: { carrierName: '' } }] } },
        },
      };
    }
    return {};
  }

  private paymentSelect() {
    return {
      id: true,
      orderId: true,
      paidAt: true,
      createdAt: true,
      status: true,
      totalAmount: true,
      unitPrice: true,
      shippingCost: true,
      commission: true,
      gatewayFee: true,
      refundedAmount: true,
      stripePaymentId: true,
      stripeBalanceTxnId: true,
      order: { select: { orderNumber: true, status: true } },
      offer: { select: { storeId: true, store: { select: { id: true, name: true } } } },
    } as const;
  }

  private shippingSelect() {
    return {
      ...this.paymentSelect(),
      offer: {
        select: {
          storeId: true,
          store: { select: { id: true, name: true } },
          orderPart: { select: { shippingClass: true, name: true } },
        },
      },
      order: {
        select: {
          orderNumber: true,
          status: true,
          shipments: {
            orderBy: { createdAt: 'desc' as const },
            take: 1,
            select: { carrierName: true, trackingNumber: true, waybill: { select: { waybillNumber: true } } },
          },
        },
      },
    };
  }

  private paymentColumns(): Col[] {
    return [
      { key: 'orderNumber', labelAr: 'رقم الطلب', labelEn: 'Order', link: 'order' },
      { key: 'storeName', labelAr: 'المتجر', labelEn: 'Store', link: 'store' },
      { key: 'paidAt', labelAr: 'تاريخ الدفع', labelEn: 'Paid at' },
      { key: 'status', labelAr: 'الحالة', labelEn: 'Status' },
      { key: 'totalAmount', labelAr: 'إجمالي العميل', labelEn: 'Customer total', money: true },
      { key: 'unitPrice', labelAr: 'قيمة القطعة', labelEn: 'Part value', money: true },
      { key: 'shippingCost', labelAr: 'الشحن المحصّل', labelEn: 'Shipping collected', money: true },
      { key: 'commission', labelAr: 'العمولة المخزّنة', labelEn: 'Stored commission', money: true },
      { key: 'gatewayFee', labelAr: 'رسم البوابة المخزّن', labelEn: 'Stored gateway fee', money: true },
      { key: 'refundedAmount', labelAr: 'المسترد', labelEn: 'Refunded', money: true },
    ];
  }

  private paymentRow(row: {
    orderId: string;
    paidAt: Date | null;
    createdAt: Date;
    status: string;
    totalAmount: unknown;
    unitPrice: unknown;
    shippingCost: unknown;
    commission: unknown;
    gatewayFee: unknown;
    refundedAmount: unknown;
    order: { orderNumber: string; status: string };
    offer: { storeId: string; store: { id: string; name: string } };
  }): Row {
    return {
      orderId: row.orderId,
      orderNumber: row.order.orderNumber,
      storeId: row.offer.storeId,
      storeName: row.offer.store.name,
      paidAt: (row.paidAt || row.createdAt).toISOString(),
      status: row.status,
      orderStatus: row.order.status,
      totalAmount: roundMoney(num(row.totalAmount)),
      unitPrice: roundMoney(num(row.unitPrice)),
      shippingCost: roundMoney(num(row.shippingCost)),
      commission: roundMoney(num(row.commission)),
      gatewayFee: roundMoney(num(row.gatewayFee)),
      refundedAmount: roundMoney(num(row.refundedAmount)),
    };
  }

  private shippingRow(row: ShippingPayment): Row {
    const shipment = row.order.shipments[0];
    const labels = shippingClassLabels(row.offer.orderPart?.shippingClass);
    const carrier = carrierLabel(shipment?.carrierName);
    return {
      ...this.paymentRow(row),
      carrierName: carrier.ar,
      carrierNameEn: carrier.en,
      waybillNumber: shipment?.waybill?.waybillNumber || shipment?.trackingNumber || '',
      shippingClass: labels.ar,
      shippingClassEn: labels.en,
      collectedFromCustomer: roundMoney(num(row.shippingCost)),
      bearer: 'CUSTOMER',
    };
  }

  private caseFeeSelect() {
    return {
      gatewayFeeAmount: true,
      refundFeeAmount: true,
      shippingRoundtrip: true,
      feeBearer: true,
      shippingPayee: true,
      adjudicationFeeAmount: true,
      adjudicationFeePayee: true,
      adjudicationFeePaymentStatus: true,
      shippingPaymentStatus: true,
    } as const;
  }

  private caseSelect() {
    return {
      ...this.caseFeeSelect(),
      id: true,
      orderId: true,
      caseReference: true,
      reason: true,
      faultParty: true,
      finalCustomerRefundAmount: true,
      refundExecutionStatus: true,
      verdictIssuedAt: true,
      createdAt: true,
      invoiceId: true,
      storeId: true,
      order: { select: { orderNumber: true } },
      offer: { select: { orderPart: { select: { name: true } }, shippingCost: true } },
    } as const;
  }

  private caseInput(row: {
    gatewayFeeAmount: unknown;
    refundFeeAmount: unknown;
    shippingRoundtrip: unknown;
    feeBearer: string | null;
    shippingPayee: string | null;
    adjudicationFeeAmount: unknown;
    adjudicationFeePayee: string | null;
    adjudicationFeePaymentStatus: string | null;
    shippingPaymentStatus: string | null;
  }) {
    return {
      gatewayFeeAmount: num(row.gatewayFeeAmount),
      refundFeeAmount: num(row.refundFeeAmount),
      shippingRoundtrip: num(row.shippingRoundtrip),
      feeBearer: row.feeBearer,
      shippingPayee: row.shippingPayee,
      adjudicationFeeAmount: num(row.adjudicationFeeAmount),
      adjudicationFeePayee: row.adjudicationFeePayee,
      adjudicationFeePaymentStatus: row.adjudicationFeePaymentStatus,
      shippingPaymentStatus: row.shippingPaymentStatus,
    };
  }

  private caseRow(
    row: {
      id: string;
      orderId: string;
      caseReference: string | null;
      reason: string;
      faultParty: string | null;
      finalCustomerRefundAmount: unknown;
      refundExecutionStatus: string;
      verdictIssuedAt: Date | null;
      createdAt: Date;
      invoiceId: string | null;
      storeId: string | null;
      returnType?: string | null;
      order: { orderNumber: string };
      offer: { orderPart: { name: string } | null; shippingCost: unknown } | null;
    } & Parameters<AccountingReportsService['caseInput']>[0],
    source: 'return' | 'dispute',
  ): Row {
    const amounts = casePartyAmounts(this.caseInput(row));
    const warranty = row.returnType === 'EXCHANGE' || row.faultParty === 'WARRANTY';
    return {
      id: row.id,
      source,
      orderId: row.orderId,
      orderNumber: row.order.orderNumber,
      storeId: row.storeId,
      partName: row.offer?.orderPart?.name || '',
      invoiceId: row.invoiceId,
      invoiceNumber: row.invoiceId || '',
      caseReference: row.caseReference || row.id,
      reason: row.reason,
      customerRefund: roundMoney(num(row.finalCustomerRefundAmount)),
      gatewayFeeAmount: roundMoney(num(row.gatewayFeeAmount)),
      refundFeeAmount: roundMoney(num(row.refundFeeAmount)),
      outboundShipping: roundMoney(num(row.offer?.shippingCost)),
      shippingRoundtrip: roundMoney(num(row.shippingRoundtrip)),
      feeBearer: row.feeBearer || '',
      shippingPayee: row.shippingPayee || '',
      merchantDeducted: amounts.merchantDeducted,
      merchantRemaining: amounts.merchantRemaining,
      platformBorne: amounts.platformBorne,
      refundExecutionStatus: row.refundExecutionStatus,
      warranty: warranty ? 'YES' : 'NO',
      closedAt: row.verdictIssuedAt ? row.verdictIssuedAt.toISOString() : '',
      createdAt: row.createdAt.toISOString(),
    };
  }

  private card(key: string, labelAr: string, labelEn: string, value: number | string, money = true): Card {
    return { key, labelAr, labelEn, value: typeof value === 'number' ? roundMoney(value) : value, money };
  }

  private sumRows(rows: Row[], key: string): number {
    return roundMoney(rows.reduce((sum, row) => sum + num(row[key]), 0));
  }

  private lang(query: QueryBag): 'ar' | 'en' {
    return asText(query.lang) === 'en' ? 'en' : 'ar';
  }

  private toCsv(report: ReportPayload, lang: 'ar' | 'en'): string {
    const lines: string[] = [];
    lines.push(this.csv([lang === 'ar' ? report.titleAr : report.titleEn]));
    lines.push(this.csv(['E-Tashleh', report.currency, report.generatedAt]));
    lines.push(this.csv([report.period.start || '', report.period.end || '']));
    for (const card of report.cards) {
      lines.push(this.csv([lang === 'ar' ? card.labelAr : card.labelEn, card.value]));
    }
    lines.push('');
    this.pushTable(lines, report.columns, report.rows, lang);
    for (const section of report.sections) {
      lines.push('');
      lines.push(this.csv([lang === 'ar' ? section.titleAr : section.titleEn]));
      this.pushTable(lines, section.columns, section.rows, lang);
    }
    if (report.truncated) lines.push(this.csv([`truncated ${report.total}`]));
    return lines.join('\n');
  }

  private pushTable(lines: string[], columns: Col[], rows: Row[], lang: 'ar' | 'en') {
    lines.push(this.csv(columns.map((col) => (lang === 'ar' ? col.labelAr : col.labelEn))));
    for (const row of rows) lines.push(this.csv(columns.map((col) => row[col.key] ?? '')));
  }

  private csv(cells: Array<string | number | null>): string {
    return cells
      .map((cell) => {
        const text = cell == null ? '' : String(cell);
        return `"${text.replace(/"/g, '""')}"`;
      })
      .join(',');
  }

  private fillWorkbook(workbook: import('exceljs').Workbook, report: ReportPayload, lang: 'ar' | 'en') {
    const sheet = workbook.addWorksheet(lang === 'ar' ? 'الكشف' : 'Statement');
    const title = lang === 'ar' ? report.titleAr : report.titleEn;
    sheet.mergeCells('A1:F1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = `E-TASHLEH — ${title}`;
    titleCell.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB8860B' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 32;
    sheet.getCell('A2').value = 'E-Tashleh.net — ELLIPP FZ LLC';
    sheet.getCell('A3').value = `${lang === 'ar' ? 'تاريخ الإصدار' : 'Issued'}: ${report.generatedAt}`;
    sheet.getCell('A4').value = `${lang === 'ar' ? 'الفترة' : 'Period'}: ${report.period.start || '—'} → ${report.period.end || '—'}`;
    sheet.getCell('A5').value = `${lang === 'ar' ? 'العملة' : 'Currency'}: AED`;
    const logo = this.readLogo();
    if (logo) {
      try {
        const image = workbook.addImage({ buffer: logo as unknown as ArrayBuffer, extension: 'png' });
        sheet.addImage(image, { tl: { col: 6, row: 0 }, ext: { width: 48, height: 48 } });
      } catch {
        sheet.getCell('A6').value = 'E-TASHLEH';
      }
    }
    let rowIndex = 8;
    sheet.getRow(rowIndex).values = [
      lang === 'ar' ? 'المؤشر' : 'Metric',
      lang === 'ar' ? 'القيمة' : 'Value',
    ];
    this.paintHeader(sheet.getRow(rowIndex));
    for (const card of report.cards) {
      rowIndex += 1;
      sheet.getRow(rowIndex).values = [lang === 'ar' ? card.labelAr : card.labelEn, card.value];
    }
    rowIndex += 2;
    rowIndex = this.writeSheetTable(sheet, rowIndex, report.columns, report.rows, lang);
    for (const section of report.sections) {
      rowIndex += 2;
      sheet.getCell(`A${rowIndex}`).value = lang === 'ar' ? section.titleAr : section.titleEn;
      sheet.getCell(`A${rowIndex}`).font = { bold: true, color: { argb: 'FFB8860B' } };
      rowIndex += 1;
      rowIndex = this.writeSheetTable(sheet, rowIndex, section.columns, section.rows, lang);
    }
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.columns.forEach((column) => {
      column.width = 24;
    });
  }

  private writeSheetTable(
    sheet: import('exceljs').Worksheet,
    start: number,
    columns: Col[],
    rows: Row[],
    lang: 'ar' | 'en',
  ): number {
    const header = sheet.getRow(start);
    header.values = columns.map((col) => (lang === 'ar' ? col.labelAr : col.labelEn));
    this.paintHeader(header);
    rows.forEach((row, index) => {
      const excelRow = sheet.getRow(start + 1 + index);
      excelRow.values = columns.map((col) => row[col.key] ?? '');
      if (index % 2 === 1) {
        excelRow.eachCell((cell) => {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F1DE' } };
        });
      }
    });
    return start + rows.length + 1;
  }

  private paintHeader(row: import('exceljs').Row) {
    row.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB8860B' } };
    });
  }

  private readLogo(): Buffer | null {
    const candidates = [
      path.resolve(process.cwd(), 'Frontend/public/logo.webp'),
      path.resolve(process.cwd(), '../Frontend/public/logo.webp'),
    ];
    for (const file of candidates) {
      try {
        if (fs.existsSync(file)) return fs.readFileSync(file);
      } catch {
        continue;
      }
    }
    return null;
  }
}

type ShippingPayment = {
  orderId: string;
  paidAt: Date | null;
  createdAt: Date;
  status: string;
  totalAmount: unknown;
  unitPrice: unknown;
  shippingCost: unknown;
  commission: unknown;
  gatewayFee: unknown;
  refundedAmount: unknown;
  offer: {
    storeId: string;
    store: { id: string; name: string };
    orderPart: { shippingClass: string | null; name: string } | null;
  };
  order: {
    orderNumber: string;
    status: string;
    shipments: Array<{ carrierName: string | null; trackingNumber: string | null; waybill: { waybillNumber: string } | null }>;
  };
};
