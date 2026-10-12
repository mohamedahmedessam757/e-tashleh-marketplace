import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminDateRange,
  buildAdminDateRange,
  buildPaymentDateFilter,
} from './admin-financial-metrics.util';
import {
  assertPeriodWithinLimit,
  casePartyAmounts,
  clampPage,
  num,
  roundMoney,
  unpostedOpenObligations,
} from './accounting-reports.util';
import { computeMerchantEscrowBalances } from './merchant-wallet-metrics.util';
import { loadMerchantObligationsLedger } from './store-settlement-liabilities.util';
import {
  MERCHANT_MOVEMENT_TYPES,
  MERCHANT_SETTLEMENT_STATUSES,
  MERCHANT_TRANSFER_STATUSES,
  MerchantReportId,
  assertAllowList,
  assertMerchantReportId,
  merchantChargesTotal,
  merchantFeesTotal,
  merchantNetPosition,
  pickLatestOfferPayments,
  sanitizeOrderNumber,
  sumPickedMerchantSales,
} from './merchant-financial-center.util';

type QueryBag = Record<string, unknown>;
type Row = Record<string, string | number | null>;
type Col = { key: string; labelAr: string; labelEn: string; money?: boolean };
type Card = {
  key: string;
  labelAr: string;
  labelEn: string;
  value: number | string;
  money?: boolean;
  hintAr?: string;
  hintEn?: string;
};
type Section = { id: string; titleAr: string; titleEn: string; columns: Col[]; rows: Row[] };

type ReportPayload = {
  reportId: MerchantReportId;
  titleAr: string;
  titleEn: string;
  generatedAt: string;
  currency: 'AED';
  period: { start: string | null; end: string | null };
  filters: { orderNumber: string | null; movement: string | null; settlement: string | null; transfer: string | null };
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

const FAIL: Record<string, string> = {
  UNKNOWN_REPORT: 'Unknown merchant report',
  PERIOD_TOO_LONG: 'Period cannot exceed 366 days',
  PERIOD_ORDER: 'Period end is before the start',
  PERIOD_INVALID: 'Invalid period',
  MOVEMENT_INVALID: 'Invalid movement type',
  SETTLEMENT_INVALID: 'Invalid settlement status',
  TRANSFER_INVALID: 'Invalid transfer status',
  FORMAT_INVALID: 'Use csv or xlsx. PDF is built in the browser.',
  STORE_FORBIDDEN: 'Store filter is not accepted',
};

function fail(code: string): never {
  throw new BadRequestException(FAIL[code] || code);
}

function asText(value: unknown): string {
  return String(value ?? '').trim();
}

function sheetText(value: string | number | null | undefined): string | number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const text = value == null ? '' : String(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

@Injectable()
export class MerchantFinancialCenterService {
  constructor(private readonly prisma: PrismaService) {}

  async getReport(userId: string, role: string | undefined, reportId: string, query: QueryBag, isExport = false): Promise<ReportPayload> {
    if (String(role || '').toUpperCase() !== 'VENDOR') throw new ForbiddenException('Vendor only');
    let id: MerchantReportId;
    try {
      id = assertMerchantReportId(reportId);
    } catch (error) {
      fail((error as Error).message);
    }
    const store = await this.storeFor(userId, query);
    const parsed = this.parseQuery(query, isExport);
    switch (id) {
      case 'summary':
        return this.summary(store, parsed);
      case 'statement':
        return this.statement(store, parsed);
      case 'transfers':
        return this.transfers(store, parsed);
      case 'commission':
        return this.commission(store, parsed);
      case 'returns':
        return this.returns(store, parsed);
      default:
        fail('UNKNOWN_REPORT');
    }
  }

  async writeExport(userId: string, role: string | undefined, reportId: string, query: QueryBag, format: string, res: Response): Promise<void> {
    const kind = String(format || '').toLowerCase();
    if (kind === 'pdf') fail('FORMAT_INVALID');
    if (kind !== 'csv' && kind !== 'xlsx') fail('FORMAT_INVALID');
    const report = await this.getReport(userId, role, reportId, query, true);
    const filename = `merchant-${report.reportId}-${report.generatedAt.slice(0, 10)}.${kind}`;
    const lang = asText(query.lang) === 'en' ? 'en' : 'ar';
    if (kind === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send('\uFEFF' + this.toCsv(report, lang));
      return;
    }
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'E-Tashleh';
    this.fillWorkbook(workbook, report, lang);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  }

  private async storeFor(userId: string, query: QueryBag) {
    const store = await this.prisma.store.findUnique({
      where: { ownerId: userId },
      select: { id: true, ownerId: true, name: true, balance: true },
    });
    if (!store) throw new NotFoundException('Store not found');
    const requested = asText(query.storeId);
    if (requested && requested !== store.id) fail('STORE_FORBIDDEN');
    return store;
  }

  private parseQuery(query: QueryBag, isExport: boolean) {
    const from = asText(query.from || query.startDate);
    const to = asText(query.to || query.endDate);
    if (from && Number.isNaN(new Date(from).getTime())) fail('PERIOD_INVALID');
    if (to && Number.isNaN(new Date(to).getTime())) fail('PERIOD_INVALID');
    const range = buildAdminDateRange({ startDate: from || undefined, endDate: to || undefined });
    try {
      assertPeriodWithinLimit(range.startDate, range.endDate);
    } catch (error) {
      fail((error as Error).message);
    }
    let movement: string | null = null;
    let settlement: string | null = null;
    let transfer: string | null = null;
    try {
      movement = assertAllowList(asText(query.movement) || null, MERCHANT_MOVEMENT_TYPES, 'MOVEMENT_INVALID');
      settlement = assertAllowList(asText(query.settlement) || null, MERCHANT_SETTLEMENT_STATUSES, 'SETTLEMENT_INVALID');
      transfer = assertAllowList(asText(query.transfer) || null, MERCHANT_TRANSFER_STATUSES, 'TRANSFER_INVALID');
    } catch (error) {
      fail((error as Error).message);
    }
    const page = clampPage(query.page, isExport);
    return {
      range,
      orderNumber: sanitizeOrderNumber(query.orderNumber),
      movement,
      settlement,
      transfer,
      ...page,
      isExport,
    };
  }

  private async summary(store: { id: string; name: string; balance: unknown }, parsed: ReturnType<MerchantFinancialCenterService['parseQuery']>): Promise<ReportPayload> {
    const [picked, escrow, ledger, withdrawn, fees] = await Promise.all([
      this.pickedPayments(store.id, parsed.range),
      computeMerchantEscrowBalances(this.prisma, store.id),
      loadMerchantObligationsLedger(this.prisma, store.id),
      this.withdrawnTotal(store.id, parsed.range),
      this.merchantFeeRows(store.id, parsed.range),
    ]);
    const sales = sumPickedMerchantSales(picked);
    const otherFees = merchantFeesTotal(fees);
    const charges = merchantChargesTotal(sales.commission, otherFees);
    const caseRefunds = roundMoney(fees.reduce((sum, row) => sum + num(row.finalCustomerRefundAmount), 0));
    const available = roundMoney(num(store.balance));
    const openDebt = roundMoney(ledger.totalDue);
    const net = merchantNetPosition(available, ledger.lines);
    return this.envelope(parsed, 'summary', `المركز المالي · ${store.name}`, `Financial center · ${store.name}`, {
      notes: [
        {
          ar: 'إجمالي المبيعات يحسب سعر القطعة مرة واحدة لكل عرض، بنفس قاعدة بطاقة المحفظة، ضمن الفترة المختارة. عند كل الوقت ومن غير فلاتر يساوي بطاقة المحفظة. الرصيد المتاح والمعلّق والمجمّد لقطة حالية وليست مجموع الفترة. صافي الرصيد = المتاح − الالتزامات المفتوحة التي لم تُخصم من الرصيد.',
          en: 'Sales use the wallet rule: part price once per offer, limited to the selected period. With all time and no extra filters, sales match the wallet card. Available, pending, and frozen balances are the current snapshot, not the period total. Net position is available balance minus open debts that are not already posted to the balance.',
        },
      ],
      cards: [
        this.card('sales', 'إجمالي المبيعات', 'Sales', sales.sales, true, 'سعر القطعة مرة واحدة لكل عرض', 'Part price once per offer'),
        this.card('charges', 'إجمالي العمولات والخصومات', 'Commissions and deductions', charges, true, 'عمولة المنصة المخزّنة + الرسوم التي يتحملها المتجر', 'Stored commission plus fees the store bears'),
        this.card('commission', 'عمولة المنصة', 'Platform commission', sales.commission),
        this.card('otherFees', 'رسوم يتحملها المتجر', 'Fees borne by the store', otherFees),
        this.card('refundsInside', 'مسترد داخل المبيعات', 'Refunds inside sales', sales.refundsInside),
        this.card('caseRefunds', 'استرداد القضايا', 'Case refunds', caseRefunds),
        this.card('available', 'المستحقات المتاحة', 'Available', available, true, 'لقطة حالية من رصيد المتجر', 'Current store balance'),
        this.card('pending', 'المستحقات المعلقة', 'Pending', escrow.pending, true, 'ضمان معلّق الآن', 'Escrow held now'),
        this.card('frozen', 'المجمّد', 'Frozen', escrow.frozen, true, 'لقطة حالية', 'Current snapshot'),
        this.card('withdrawn', 'إجمالي المبالغ المحولة', 'Transferred', withdrawn),
        this.card('openDebt', 'المبالغ المستحقة على المتجر', 'Owed by the store', openDebt),
        this.card('net', 'صافي الرصيد', 'Net position', net),
      ],
      columns: [],
      rows: [],
      sections: [],
      total: 0,
      truncated: false,
    });
  }

  private async statement(store: { id: string; ownerId: string }, parsed: ReturnType<MerchantFinancialCenterService['parseQuery']>): Promise<ReportPayload> {
    const createdAt = buildPaymentDateFilter(parsed.range);
    const and: Prisma.WalletTransactionWhereInput[] = [];
    if (parsed.orderNumber) {
      and.push({
        OR: [
          { payment: { order: { orderNumber: { contains: parsed.orderNumber, mode: 'insensitive' } } } },
          { escrow: { order: { orderNumber: { contains: parsed.orderNumber, mode: 'insensitive' } } } },
        ],
      });
    }
    if (parsed.settlement) {
      and.push({
        OR: [
          { payment: { status: { equals: parsed.settlement, mode: 'insensitive' } } },
          { escrow: { status: { equals: parsed.settlement, mode: 'insensitive' } } },
        ],
      });
    }
    const where: Prisma.WalletTransactionWhereInput = {
      userId: store.ownerId,
      role: 'VENDOR',
      ...(createdAt ? { createdAt } : {}),
      ...(parsed.movement ? { transactionType: { equals: parsed.movement, mode: 'insensitive' } } : {}),
      ...(and.length ? { AND: and } : {}),
    };
    const [total, pageRows] = await Promise.all([
      this.prisma.walletTransaction.count({ where }),
      this.prisma.walletTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
        select: {
          id: true,
          createdAt: true,
          type: true,
          transactionType: true,
          amount: true,
          balanceAfter: true,
          payment: {
            select: {
              status: true,
              totalAmount: true,
              shippingCost: true,
              refundedAmount: true,
              order: { select: { id: true, orderNumber: true } },
            },
          },
          escrow: {
            select: {
              status: true,
              order: { select: { id: true, orderNumber: true } },
            },
          },
        },
      }),
    ]);
    const columns: Col[] = [
      { key: 'createdAt', labelAr: 'التاريخ', labelEn: 'Date' },
      { key: 'orderNumber', labelAr: 'رقم الطلب', labelEn: 'Order' },
      { key: 'movement', labelAr: 'نوع الحركة', labelEn: 'Movement' },
      { key: 'orderTotal', labelAr: 'إجمالي الطلب', labelEn: 'Order total', money: true },
      { key: 'faultFee', labelAr: 'رسوم الشحن أو الخطأ', labelEn: 'Shipping or fault fee', money: true },
      { key: 'refundAmount', labelAr: 'الإلغاء والاسترداد', labelEn: 'Refund', money: true },
      { key: 'merchantCredit', labelAr: 'المستحق للمتجر', labelEn: 'Due to the store', money: true },
      { key: 'transferred', labelAr: 'المبلغ المحول', labelEn: 'Transferred', money: true },
      { key: 'settlement', labelAr: 'حالة التسوية', labelEn: 'Settlement' },
      { key: 'balanceAfter', labelAr: 'الرصيد بعد الحركة', labelEn: 'Balance after', money: true },
    ];
    const rows: Row[] = pageRows.map((row) => {
      const movement = String(row.transactionType || '').toUpperCase();
      const fault = ['SHIPPING_FEE', 'ADJUDICATION_FEE', 'PENALTY', 'FRAUD_PENALTY'].includes(movement);
      const isWithdrawal = movement === 'WITHDRAWAL';
      const order = row.payment?.order || row.escrow?.order;
      return {
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        orderId: order?.id || null,
        orderNumber: order?.orderNumber || '',
        movement,
        orderTotal: row.payment ? roundMoney(num(row.payment.totalAmount)) : null,
        faultFee: fault ? roundMoney(num(row.amount)) : 0,
        refundAmount: movement === 'REFUND' ? roundMoney(num(row.amount)) : 0,
        merchantCredit: row.type === 'CREDIT' && !isWithdrawal ? roundMoney(num(row.amount)) : 0,
        transferred: isWithdrawal ? roundMoney(num(row.amount)) : 0,
        settlement: row.payment?.status || row.escrow?.status || '',
        balanceAfter: row.balanceAfter == null ? null : roundMoney(num(row.balanceAfter)),
      };
    });
    return this.envelope(parsed, 'statement', 'كشف الحساب المالي', 'Financial statement', {
      notes: [
        {
          ar: 'الصفوف من سجل محفظة المتجر. لا يُنشأ رصيد جارٍ إذا كانت الحركة بلا رصيد بعد العملية.',
          en: 'Rows come from the store wallet ledger. A running balance is left blank when the movement has none stored.',
        },
      ],
      cards: [],
      columns,
      rows,
      sections: [],
      total,
      truncated: parsed.isExport && total > parsed.pageSize,
    });
  }

  private async transfers(store: { id: string }, parsed: ReturnType<MerchantFinancialCenterService['parseQuery']>): Promise<ReportPayload> {
    const createdAt = buildPaymentDateFilter(parsed.range);
    const where: Prisma.WithdrawalRequestWhereInput = {
      storeId: store.id,
      ...(parsed.transfer ? { status: parsed.transfer } : {}),
      ...(createdAt
        ? { OR: [{ completedAt: createdAt }, { completedAt: null, createdAt }] }
        : {}),
    };
    const [total, pageRows, withdrawn] = await Promise.all([
      this.prisma.withdrawalRequest.count({ where }),
      this.prisma.withdrawalRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
        select: {
          id: true,
          createdAt: true,
          completedAt: true,
          amount: true,
          payoutMethod: true,
          status: true,
          stripeTransferId: true,
        },
      }),
      this.withdrawnTotal(store.id, parsed.range),
    ]);
    return this.envelope(parsed, 'transfers', 'التحويلات والتسويات', 'Transfers and settlements', {
      notes: [
        {
          ar: 'التحويل يخص الرصيد المتاح وليس طلبًا واحدًا. لا يوجد رقم بنكي مستقل؛ مرجع Stripe يُعرض إن وُجد.',
          en: 'A transfer is from the available balance, not one order. There is no separate bank reference; the Stripe transfer id is shown when it exists.',
        },
      ],
      cards: [this.card('withdrawn', 'المحوّل في الفترة', 'Transferred in the period', withdrawn)],
      columns: [
        { key: 'id', labelAr: 'رقم التحويل', labelEn: 'Transfer' },
        { key: 'createdAt', labelAr: 'التاريخ', labelEn: 'Date' },
        { key: 'amount', labelAr: 'المبلغ', labelEn: 'Amount', money: true },
        { key: 'payoutMethod', labelAr: 'طريقة التحويل', labelEn: 'Method' },
        { key: 'status', labelAr: 'الحالة', labelEn: 'Status' },
        { key: 'reference', labelAr: 'المرجع', labelEn: 'Reference' },
      ],
      rows: pageRows.map((row) => ({
        id: row.id,
        createdAt: (row.completedAt || row.createdAt).toISOString(),
        amount: roundMoney(num(row.amount)),
        payoutMethod: row.payoutMethod,
        status: row.status,
        reference: row.stripeTransferId || '',
      })),
      sections: [],
      total,
      truncated: parsed.isExport && total > parsed.pageSize,
    });
  }

  private async commission(store: { id: string }, parsed: ReturnType<MerchantFinancialCenterService['parseQuery']>): Promise<ReportPayload> {
    const picked = await this.pickedPayments(store.id, parsed.range);
    const filtered = parsed.orderNumber
      ? picked.filter((row) => row.orderNumber.toLowerCase().includes(parsed.orderNumber!.toLowerCase()))
      : picked;
    const totals = sumPickedMerchantSales(filtered);
    const cases = await this.caseRows(store.id, parsed);
    const otherFees = roundMoney(cases.reduce((sum, row) => sum + num(row.merchantDeducted), 0));
    const start = (parsed.page - 1) * parsed.pageSize;
    const pageRows = filtered.slice(start, start + parsed.pageSize);
    return this.envelope(parsed, 'commission', 'العمولات والخصومات', 'Commissions and deductions', {
      notes: [
        {
          ar: 'العمولة هي المبلغ المخزّن وقت الدفع، مرة واحدة لكل عرض. لا تُعاد حساب النسبة. الخصومات الأخرى هي ما يتحمله المتجر من الإرجاع والنزاع.',
          en: 'Commission is the amount stored at payment, once per offer. The rate is not recalculated. Other deductions are what the store bears on returns and disputes.',
        },
      ],
      cards: [
        this.card('commission', 'عمولة المنصة', 'Platform commission', totals.commission),
        this.card('otherFees', 'رسوم يتحملها المتجر', 'Fees borne by the store', otherFees),
        this.card('sales', 'قيمة القطع', 'Part value', totals.sales),
      ],
      columns: [
        { key: 'paidAt', labelAr: 'التاريخ', labelEn: 'Date' },
        { key: 'orderNumber', labelAr: 'الطلب', labelEn: 'Order' },
        { key: 'unitPrice', labelAr: 'سعر القطعة', labelEn: 'Part price', money: true },
        { key: 'commission', labelAr: 'العمولة', labelEn: 'Commission', money: true },
        { key: 'refundedAmount', labelAr: 'مسترد داخل الدفعة', labelEn: 'Refunded on the payment', money: true },
      ],
      rows: pageRows.map((row) => ({
        orderId: row.orderId,
        orderNumber: row.orderNumber,
        paidAt: row.paidAt instanceof Date ? row.paidAt.toISOString() : String(row.paidAt),
        unitPrice: roundMoney(num(row.unitPrice)),
        commission: roundMoney(num(row.commission)),
        refundedAmount: roundMoney(num(row.refundedAmount)),
      })),
      sections: [this.deductionTable(cases, parsed)],
      total: filtered.length,
      truncated: parsed.isExport && (filtered.length > parsed.pageSize || cases.length > parsed.pageSize),
    });
  }

  private async caseRows(storeId: string, parsed: ReturnType<MerchantFinancialCenterService['parseQuery']>): Promise<Row[]> {
    const createdAt = buildPaymentDateFilter(parsed.range);
    const where = {
      storeId,
      ...(createdAt ? { createdAt } : {}),
      ...(parsed.orderNumber
        ? { order: { orderNumber: { contains: parsed.orderNumber, mode: 'insensitive' as const } } }
        : {}),
    };
    const select = {
      id: true,
      orderId: true,
      caseReference: true,
      reason: true,
      finalCustomerRefundAmount: true,
      refundExecutionStatus: true,
      verdictIssuedAt: true,
      createdAt: true,
      gatewayFeeAmount: true,
      refundFeeAmount: true,
      shippingRoundtrip: true,
      feeBearer: true,
      shippingPayee: true,
      adjudicationFeeAmount: true,
      adjudicationFeePayee: true,
      adjudicationFeePaymentStatus: true,
      shippingPaymentStatus: true,
      order: { select: { orderNumber: true } },
    };
    const [returns, disputes] = await Promise.all([
      this.prisma.returnRequest.findMany({ where, orderBy: { createdAt: 'desc' }, select: { ...select, returnType: true } }),
      this.prisma.dispute.findMany({ where, orderBy: { createdAt: 'desc' }, select }),
    ]);
    return [
      ...returns.map((row) => this.returnRow(row, 'return')),
      ...disputes.map((row) => this.returnRow(row, 'dispute')),
    ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  private deductionTable(rows: Row[], parsed: ReturnType<MerchantFinancialCenterService['parseQuery']>): Section {
    const start = (parsed.page - 1) * parsed.pageSize;
    return {
      id: 'deductions',
      titleAr: 'الخصومات الأخرى',
      titleEn: 'Other deductions',
      columns: [
        { key: 'createdAt', labelAr: 'التاريخ', labelEn: 'Date' },
        { key: 'orderNumber', labelAr: 'الطلب', labelEn: 'Order' },
        { key: 'source', labelAr: 'المصدر', labelEn: 'Source' },
        { key: 'reason', labelAr: 'السبب', labelEn: 'Reason' },
        { key: 'merchantDeducted', labelAr: 'خُصم على المتجر', labelEn: 'Charged to store', money: true },
        { key: 'merchantRemaining', labelAr: 'متبقي على المتجر', labelEn: 'Still due', money: true },
      ],
      rows: rows.slice(start, start + parsed.pageSize),
    };
  }

  private async returns(store: { id: string }, parsed: ReturnType<MerchantFinancialCenterService['parseQuery']>): Promise<ReportPayload> {
    const merged = await this.caseRows(store.id, parsed);
    const start = (parsed.page - 1) * parsed.pageSize;
    const pageRows = merged.slice(start, start + parsed.pageSize);
    const customerRefund = roundMoney(merged.reduce((sum, row) => sum + num(row.customerRefund), 0));
    const deducted = roundMoney(merged.reduce((sum, row) => sum + num(row.merchantDeducted), 0));
    return this.envelope(parsed, 'returns', 'الإرجاع والاسترداد', 'Returns and refunds', {
      notes: [
        {
          ar: 'ما خُصم على المتجر هو رسوم الخطأ والشحن التي يتحملها، وليس مبلغ استرداد العميل كاملًا.',
          en: 'The amount charged to the store is the fault and shipping cost it bears, not the full customer refund.',
        },
      ],
      cards: [
        this.card('caseRefunds', 'استرداد القضايا', 'Case refunds', customerRefund),
        this.card('deducted', 'خُصم على المتجر', 'Charged to the store', deducted),
      ],
      columns: [
        { key: 'createdAt', labelAr: 'التاريخ', labelEn: 'Date' },
        { key: 'orderNumber', labelAr: 'الطلب', labelEn: 'Order' },
        { key: 'source', labelAr: 'المصدر', labelEn: 'Source' },
        { key: 'reason', labelAr: 'السبب', labelEn: 'Reason' },
        { key: 'customerRefund', labelAr: 'مسترد للعميل', labelEn: 'Customer refund', money: true },
        { key: 'merchantDeducted', labelAr: 'خُصم على المتجر', labelEn: 'Charged to store', money: true },
        { key: 'merchantRemaining', labelAr: 'متبقي على المتجر', labelEn: 'Still due', money: true },
        { key: 'refundExecutionStatus', labelAr: 'الحالة', labelEn: 'Status' },
      ],
      rows: pageRows,
      sections: [],
      total: merged.length,
      truncated: parsed.isExport && merged.length > parsed.pageSize,
    });
  }

  private returnRow(
    row: {
      id: string;
      orderId: string;
      caseReference: string | null;
      reason: string;
      finalCustomerRefundAmount: unknown;
      refundExecutionStatus: string;
      verdictIssuedAt: Date | null;
      createdAt: Date;
      gatewayFeeAmount: unknown;
      refundFeeAmount: unknown;
      shippingRoundtrip: unknown;
      feeBearer: string | null;
      shippingPayee: string | null;
      adjudicationFeeAmount: unknown;
      adjudicationFeePayee: string | null;
      adjudicationFeePaymentStatus: string | null;
      shippingPaymentStatus: string | null;
      order: { orderNumber: string };
    },
    source: 'return' | 'dispute',
  ): Row {
    const split = casePartyAmounts({
      gatewayFeeAmount: num(row.gatewayFeeAmount),
      refundFeeAmount: num(row.refundFeeAmount),
      shippingRoundtrip: num(row.shippingRoundtrip),
      feeBearer: row.feeBearer,
      shippingPayee: row.shippingPayee,
      adjudicationFeeAmount: num(row.adjudicationFeeAmount),
      adjudicationFeePayee: row.adjudicationFeePayee,
      adjudicationFeePaymentStatus: row.adjudicationFeePaymentStatus,
      shippingPaymentStatus: row.shippingPaymentStatus,
    });
    return {
      id: row.id,
      source,
      orderId: row.orderId,
      orderNumber: row.order.orderNumber,
      caseReference: row.caseReference || row.id,
      reason: row.reason,
      customerRefund: roundMoney(num(row.finalCustomerRefundAmount)),
      merchantDeducted: split.merchantDeducted,
      merchantRemaining: split.merchantRemaining,
      refundExecutionStatus: row.refundExecutionStatus,
      closedAt: row.verdictIssuedAt ? row.verdictIssuedAt.toISOString() : '',
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async pickedPayments(storeId: string, range: AdminDateRange) {
    const dateFilter = buildPaymentDateFilter(range);
    const rows = await this.prisma.paymentTransaction.findMany({
      where: {
        status: 'SUCCESS',
        offer: { storeId },
        order: { status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        ...(dateFilter
          ? { OR: [{ paidAt: dateFilter }, { paidAt: null, createdAt: dateFilter }] }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        offerId: true,
        paidAt: true,
        createdAt: true,
        unitPrice: true,
        commission: true,
        refundedAmount: true,
        totalAmount: true,
        orderId: true,
        order: { select: { orderNumber: true } },
      },
    });
    return pickLatestOfferPayments(
      rows.map((row) => ({
        offerId: row.offerId,
        at: row.createdAt,
        paidAt: row.paidAt || row.createdAt,
        unitPrice: row.unitPrice,
        commission: row.commission,
        refundedAmount: row.refundedAmount,
        totalAmount: row.totalAmount,
        orderId: row.orderId,
        orderNumber: row.order.orderNumber,
      })),
    );
  }

  private async merchantFeeRows(storeId: string, range: AdminDateRange) {
    const createdAt = buildPaymentDateFilter(range);
    const where = { storeId, ...(createdAt ? { createdAt } : {}) };
    const select = {
      finalCustomerRefundAmount: true,
      gatewayFeeAmount: true,
      refundFeeAmount: true,
      shippingRoundtrip: true,
      feeBearer: true,
      shippingPayee: true,
      adjudicationFeeAmount: true,
      adjudicationFeePayee: true,
      adjudicationFeePaymentStatus: true,
      shippingPaymentStatus: true,
    };
    const [returns, disputes] = await Promise.all([
      this.prisma.returnRequest.findMany({ where, select }),
      this.prisma.dispute.findMany({ where, select }),
    ]);
    return [...returns, ...disputes].map((row) => ({
      finalCustomerRefundAmount: row.finalCustomerRefundAmount,
      gatewayFeeAmount: num(row.gatewayFeeAmount),
      refundFeeAmount: num(row.refundFeeAmount),
      shippingRoundtrip: num(row.shippingRoundtrip),
      feeBearer: row.feeBearer,
      shippingPayee: row.shippingPayee,
      adjudicationFeeAmount: num(row.adjudicationFeeAmount),
      adjudicationFeePayee: row.adjudicationFeePayee,
      adjudicationFeePaymentStatus: row.adjudicationFeePaymentStatus,
      shippingPaymentStatus: row.shippingPaymentStatus,
    }));
  }

  private async withdrawnTotal(storeId: string, range: AdminDateRange): Promise<number> {
    const dateFilter = buildPaymentDateFilter(range);
    const agg = await this.prisma.withdrawalRequest.aggregate({
      where: {
        storeId,
        status: { in: ['COMPLETED', 'TRANSFERRED'] },
        ...(dateFilter ? { OR: [{ completedAt: dateFilter }, { completedAt: null, createdAt: dateFilter }] } : {}),
      },
      _sum: { amount: true },
    });
    return roundMoney(num(agg._sum.amount));
  }

  private envelope(
    parsed: ReturnType<MerchantFinancialCenterService['parseQuery']>,
    reportId: MerchantReportId,
    titleAr: string,
    titleEn: string,
    body: Omit<ReportPayload, 'reportId' | 'titleAr' | 'titleEn' | 'generatedAt' | 'currency' | 'period' | 'filters' | 'page' | 'pageSize'>,
  ): ReportPayload {
    return {
      reportId,
      titleAr,
      titleEn,
      generatedAt: new Date().toISOString(),
      currency: 'AED',
      period: {
        start: parsed.range.startDate ? parsed.range.startDate.toISOString() : null,
        end: parsed.range.endDate ? parsed.range.endDate.toISOString() : null,
      },
      filters: {
        orderNumber: parsed.orderNumber,
        movement: parsed.movement,
        settlement: parsed.settlement,
        transfer: parsed.transfer,
      },
      page: parsed.page,
      pageSize: parsed.pageSize,
      ...body,
    };
  }

  private card(key: string, labelAr: string, labelEn: string, value: number, money = true, hintAr?: string, hintEn?: string): Card {
    return { key, labelAr, labelEn, value: roundMoney(value), money, hintAr, hintEn };
  }

  private toCsv(report: ReportPayload, lang: 'ar' | 'en'): string {
    const lines: string[] = [];
    lines.push(this.csv([lang === 'ar' ? report.titleAr : report.titleEn, report.generatedAt]));
    lines.push(this.csv([report.period.start || '', report.period.end || '', report.currency]));
    for (const note of report.notes) lines.push(this.csv([lang === 'ar' ? note.ar : note.en]));
    for (const card of report.cards) lines.push(this.csv([lang === 'ar' ? card.labelAr : card.labelEn, card.value]));
    this.writeCsvTable(lines, report.columns, report.rows, lang);
    for (const section of report.sections) {
      lines.push(this.csv([lang === 'ar' ? section.titleAr : section.titleEn]));
      this.writeCsvTable(lines, section.columns, section.rows, lang);
    }
    return lines.join('\n');
  }

  private writeCsvTable(lines: string[], columns: Col[], rows: Row[], lang: 'ar' | 'en') {
    if (!columns.length) return;
    lines.push(this.csv(columns.map((col) => (lang === 'ar' ? col.labelAr : col.labelEn))));
    for (const row of rows) lines.push(this.csv(columns.map((col) => row[col.key] ?? '')));
  }

  private csv(cells: Array<string | number | null>): string {
    return cells.map((cell) => `"${String(sheetText(cell)).replace(/"/g, '""')}"`).join(',');
  }

  private fillWorkbook(workbook: import('exceljs').Workbook, report: ReportPayload, lang: 'ar' | 'en') {
    const sheet = workbook.addWorksheet(lang === 'ar' ? 'الكشف' : 'Statement');
    sheet.mergeCells('A1:F1');
    const title = sheet.getCell('A1');
    title.value = `E-TASHLEH — ${lang === 'ar' ? report.titleAr : report.titleEn}`;
    title.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
    title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB8860B' } };
    title.alignment = { horizontal: 'center' };
    sheet.getRow(1).height = 28;
    sheet.getCell('A2').value = lang === 'ar' ? 'تاريخ الإصدار' : 'Issued';
    sheet.getCell('B2').value = report.generatedAt;
    sheet.getCell('A3').value = lang === 'ar' ? 'الفترة' : 'Period';
    sheet.getCell('B3').value = `${report.period.start || '—'} → ${report.period.end || '—'}`;
    let rowIndex = 5;
    for (const note of report.notes) {
      sheet.getCell(rowIndex, 1).value = sheetText(lang === 'ar' ? note.ar : note.en);
      rowIndex += 1;
    }
    rowIndex += 1;
    for (const card of report.cards) {
      sheet.getCell(rowIndex, 1).value = sheetText(lang === 'ar' ? card.labelAr : card.labelEn);
      sheet.getCell(rowIndex, 2).value = sheetText(card.value);
      rowIndex += 1;
    }
    rowIndex += 1;
    rowIndex = this.writeSheetTable(sheet, rowIndex, report.columns, report.rows, lang);
    for (const section of report.sections) {
      rowIndex += 2;
      sheet.getCell(rowIndex, 1).value = sheetText(lang === 'ar' ? section.titleAr : section.titleEn);
      sheet.getCell(rowIndex, 1).font = { bold: true };
      rowIndex += 1;
      rowIndex = this.writeSheetTable(sheet, rowIndex, section.columns, section.rows, lang);
    }
    sheet.columns.forEach((column) => {
      column.width = 24;
    });
  }

  private writeSheetTable(
    sheet: import('exceljs').Worksheet,
    rowIndex: number,
    columns: Col[],
    rows: Row[],
    lang: 'ar' | 'en',
  ): number {
    if (!columns.length) return rowIndex;
    columns.forEach((col, index) => {
      const cell = sheet.getCell(rowIndex, index + 1);
      cell.value = sheetText(lang === 'ar' ? col.labelAr : col.labelEn);
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB8860B' } };
    });
    rows.forEach((row, offset) => {
      columns.forEach((col, index) => {
        const cell = sheet.getCell(rowIndex + 1 + offset, index + 1);
        cell.value = sheetText(row[col.key] ?? '');
        if (offset % 2) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F1DE' } };
      });
    });
    return rowIndex + 1 + rows.length;
  }
}
