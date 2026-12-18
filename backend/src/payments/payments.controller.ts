import { Controller, Get, Post, Body, UseGuards, Request, Query, Param, Put, ForbiddenException, BadRequestException, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { PaymentsService } from './payments.service';
import { AdminFinancialService } from './admin-financial.service';
import { AccountingReportsService } from './accounting-reports.service';
import { MerchantFinancialCenterService } from './merchant-financial-center.service';
import { ProcessPaymentDto } from './dto/process-payment.dto';
import { CreateIntentDto } from './dto/create-intent.dto';
import { AdminManualPayoutDto } from './dto/admin-payout.dto';
import { WithdrawalRequestDto } from './dto/withdrawal-request.dto';
import { CreateFinancialAdjustmentDto, CreatePlatformReconciliationDto } from './dto/financial-adjustment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { getAuditContext } from '../common/audit-context.util';
import { Response } from 'express';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
    constructor (
        private readonly paymentsService: PaymentsService,
        private readonly adminFinancialService: AdminFinancialService,
        private readonly accountingReportsService: AccountingReportsService,
        private readonly merchantFinancialCenterService: MerchantFinancialCenterService,
    ) { }

    @Post('process')
    processPayment(@Request() req, @Body() dto: ProcessPaymentDto) {
        return this.paymentsService.processPayment(req.user.id, dto);
    }

    @Post('create-intent')
    createPaymentIntent(@Request() req, @Body() dto: CreateIntentDto) {
        return this.paymentsService.createPaymentIntent(req.user.id, dto);
    }

    @Get('status/:offerId')
    getPaymentStatus(@Request() req, @Param('offerId') offerId: string) {
        return this.paymentsService.getPaymentStatus(req.user.id, offerId);
    }

    /** Fallback fulfillment when Stripe succeeds on the client before the webhook arrives. */
    @Post('confirm-intent')
    confirmPaymentIntent(@Request() req, @Body() body: { paymentIntentId: string }) {
        return this.paymentsService.confirmPaymentIntentFromClient(req.user.id, body.paymentIntentId);
    }

    @Post('shipping-intent')
    createShippingPaymentIntent(@Request() req, @Body() body: { caseId: string; caseType: 'return' | 'dispute' }) {
        return this.paymentsService.createShippingPaymentIntent(req.user.id, body.caseId, body.caseType);
    }

    @Post('shipping-checkout')
    createShippingCheckoutSession(@Request() req, @Body() body: { caseId: string; caseType: 'return' | 'dispute'; frontendUrl?: string }) {
        return this.paymentsService.createShippingCheckoutSession(req.user.id, body.caseId, body.caseType, body.frontendUrl);
    }

    @Post('adjudication-fee-checkout')
    @Throttle({ default: { limit: 10, ttl: 60000 } })
    createAdjudicationFeeCheckoutSession(
        @Request() req,
        @Body() body: { caseId: string; caseType: 'return' | 'dispute'; frontendUrl?: string },
    ) {
        if (!body?.caseId || !body?.caseType) {
            throw new BadRequestException('Case ID and Case Type are required');
        }
        if (body.caseType !== 'return' && body.caseType !== 'dispute') {
            throw new BadRequestException('Invalid case type');
        }
        return this.paymentsService.createAdjudicationFeeCheckoutSession(
            req.user.id,
            body.caseId,
            body.caseType,
            body.frontendUrl,
        );
    }

    @Post('merchant-settlement-checkout')
    @Throttle({ default: { limit: 10, ttl: 60000 } })
    createMerchantSettlementCheckoutSession(
        @Request() req,
        @Body() body: {
            caseId: string;
            caseType: 'return' | 'dispute';
            frontendUrl?: string;
            returnPath?: string;
        },
    ) {
        if (!body?.caseId || !body?.caseType) {
            throw new BadRequestException('Case ID and Case Type are required');
        }
        if (body.caseType !== 'return' && body.caseType !== 'dispute') {
            throw new BadRequestException('Invalid case type');
        }
        return this.paymentsService.createMerchantSettlementCheckoutSession(
            req.user.id,
            body.caseId,
            body.caseType,
            body.frontendUrl,
            body.returnPath,
        );
    }

    /** Client fallback when Stripe Checkout returns before webhook settles the case */
    @Post('confirm-merchant-settlement')
    @Throttle({ default: { limit: 20, ttl: 60000 } })
    confirmMerchantSettlement(
        @Request() req,
        @Body() body: { caseId: string; caseType: 'return' | 'dispute' },
    ) {
        if (!body?.caseId || !body?.caseType) {
            throw new BadRequestException('Case ID and Case Type are required');
        }
        if (body.caseType !== 'return' && body.caseType !== 'dispute') {
            throw new BadRequestException('Invalid case type');
        }
        return this.paymentsService.confirmMerchantSettlementFromClient(
            req.user.id,
            body.caseId,
            body.caseType,
        );
    }

    @Get('pending')
    getPendingPayments(@Request() req) {
        return this.paymentsService.getPendingPayments(req.user.id);
    }

    @Get('merchant/pending')
    getMerchantPendingPayments(@Request() req) {
        return this.paymentsService.getMerchantPendingPayments(req.user.id);
    }

    // --- Escrow & Wallet Endpoints ---

    @Get('customer/dashboard')
    getCustomerDashboard(@Request() req) {
        return this.paymentsService.getCustomerWalletDashboard(req.user.id);
    }

    @Get('customer/wallet')
    getCustomerWallet(@Request() req) {
        return this.paymentsService.getCustomerWallet(req.user.id);
    }

    @Get('customer/transactions')
    getCustomerTransactions(@Request() req) {
        return this.paymentsService.getCustomerTransactions(req.user.id);
    }

    @Get('customer/stripe-onboarding')
    getCustomerStripeOnboarding(@Request() req) {
        return this.paymentsService.getCustomerStripeOnboardingLink(req.user.id);
    }

    @Post('customer/bank-details')
    saveCustomerBankDetails(@Request() req, @Body() body: { bankName: string; accountHolder: string; iban: string; swift?: string }) {
        return this.paymentsService.saveCustomerBankDetails(req.user.id, body);
    }

    @Get('customer/bank-details')
    getCustomerBankDetails(@Request() req) {
        return this.paymentsService.getCustomerBankDetails(req.user.id);
    }

    @Post('customer/withdraw')
    @Throttle({ default: { limit: 3, ttl: 3600000 } })
    requestCustomerWithdrawal(@Request() req, @Body() body: WithdrawalRequestDto) {
        const { ip } = getAuditContext(req);
        return this.paymentsService.requestCustomerWithdrawal(req.user.id, body.amount, body.payoutMethod || 'BANK_TRANSFER', ip);
    }

    @Get('customer/withdrawal-limits')
    getCustomerWithdrawalLimits(@Request() req) {
        return this.paymentsService.getUserWithdrawalLimits(req.user.id, 'CUSTOMER');
    }

    @Post('customer/withdrawals/:id/cancel')
    cancelCustomerWithdrawal(@Request() req, @Param('id') id: string) {
        const { ip } = getAuditContext(req);
        return this.paymentsService.cancelWithdrawalRequest(req.user.id, id, ip);
    }

    @Get('merchant/financial-center/:reportId')
    async getMerchantFinancialCenter(
        @Request() req,
        @Param('reportId') reportId: string,
        @Query() filters: Record<string, unknown>,
        @Res({ passthrough: true }) res: Response,
    ) {
        const format = String(filters?.format || '').toLowerCase();
        if (format === 'csv' || format === 'xlsx' || format === 'pdf') {
            return this.merchantFinancialCenterService.writeExport(req.user.id, req.user.role, reportId, filters, format, res);
        }
        const full = String(filters?.full || '') === '1';
        return this.merchantFinancialCenterService.getReport(req.user.id, req.user.role, reportId, filters, full);
    }

    @Get('merchant/dashboard')
    getMerchantDashboard(
        @Request() req, 
        @Query('startDate') startDate?: string, 
        @Query('endDate') endDate?: string
    ) {
        return this.paymentsService.getMerchantWalletDashboard(req.user.id, { startDate, endDate });
    }

    @Get('admin/merchant/:targetUserId/dashboard')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getAdminMerchantDashboard(
        @Param('targetUserId') targetUserId: string,
        @Query('startDate') startDate?: string, 
        @Query('endDate') endDate?: string
    ) {
        return this.paymentsService.getMerchantWalletDashboard(targetUserId, { startDate, endDate });
    }

    @Get('merchant/wallet')
    getMerchantWallet(@Request() req) {
        return this.paymentsService.getMerchantWallet(req.user.id);
    }

    @Get('merchant/transactions')
    getMerchantTransactions(@Request() req) {
        return this.paymentsService.getMerchantTransactions(req.user.id);
    }

    @Get('merchant/obligations')
    getMerchantObligations(@Request() req) {
        return this.paymentsService.getMerchantObligations(req.user.id);
    }

    @Post('merchant/obligations/checkout')
    @Throttle({ default: { limit: 8, ttl: 60000 } })
    createMerchantObligationCheckout(
        @Request() req,
        @Body() body: { frontendUrl?: string; lineIds?: string[] },
    ) {
        return this.paymentsService.createMerchantObligationCheckoutSession(
            req.user.id,
            body?.frontendUrl,
            body?.lineIds,
        );
    }

    @Post('merchant/obligations/pay-from-wallet')
    @Throttle({ default: { limit: 5, ttl: 60000 } })
    payMerchantObligationsFromWallet(
        @Request() req,
        @Body() body: { lineIds?: string[]; expectedAmount?: number },
    ) {
        return this.paymentsService.payMerchantObligationsFromWallet(
            req.user.id,
            body?.lineIds,
            Number(body?.expectedAmount),
        );
    }

    @Post('merchant/obligations/confirm')
    @Throttle({ default: { limit: 15, ttl: 60000 } })
    confirmMerchantObligation(
        @Request() req,
        @Body() body: { sessionId?: string; paymentIntentId?: string },
    ) {
        return this.paymentsService.confirmMerchantObligationFromClient(
            req.user.id,
            body?.sessionId,
            body?.paymentIntentId,
        );
    }

    @Post('admin/release-escrow')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    releaseEscrow(
        @Body() body: { orderId?: string; paymentId?: string; offerId?: string },
        @Request() req,
    ) {
        return this.paymentsService.releaseEscrowManually(req.user.id, body);
    }

    // --- Withdrawal & Stripe Connect Endpoints ---

    @Get('merchant/stripe-onboarding')
    getStripeOnboarding(@Request() req) {
        return this.paymentsService.getStripeOnboardingLink(req.user.id);
    }

    @Post('merchant/bank-details')
    saveBankDetails(@Request() req, @Body() body: { bankName: string; accountHolder: string; iban: string; swift?: string }) {
        return this.paymentsService.saveBankDetails(req.user.id, body);
    }

    @Get('merchant/bank-details')
    getBankDetails(@Request() req) {
        return this.paymentsService.getBankDetails(req.user.id);
    }

    @Get('merchant/withdrawal-limits')
    getMerchantWithdrawalLimits(@Request() req) {
        return this.paymentsService.getUserWithdrawalLimits(req.user.id, 'VENDOR');
    }

    @Post('merchant/withdraw')
    @Throttle({ default: { limit: 3, ttl: 3600000 } })
    requestWithdrawal(@Request() req, @Body() body: WithdrawalRequestDto) {
        const { ip } = getAuditContext(req);
        return this.paymentsService.requestWithdrawal(req.user.id, body.amount, body.payoutMethod || 'BANK_TRANSFER', ip);
    }

    @Post('merchant/withdrawals/:id/cancel')
    cancelMerchantWithdrawal(@Request() req, @Param('id') id: string) {
        const { ip } = getAuditContext(req);
        return this.paymentsService.cancelWithdrawalRequest(req.user.id, id, ip);
    }

    @Get('withdrawals')
    getWithdrawals(@Request() req, @Query() filters: any) {
        return this.paymentsService.getWithdrawalRequests(req.user.id, req.user.role, filters);
    }

    @Get('withdrawals/export')
    async exportWithdrawals(
        @Request() req,
        @Query() filters: any,
        @Res() res: Response,
    ) {
        const format = (filters?.format === 'csv' ? 'csv' : 'xlsx') as 'xlsx' | 'csv';
        const role = String(req.user.role || '').toUpperCase();
        const isStaff = ['ADMIN', 'SUPER_ADMIN', 'SUPPORT', 'ACCOUNTANT'].includes(role);
        if (isStaff) {
            throw new ForbiddenException('Staff must use /payments/admin/withdrawals/export');
        }
        return this.paymentsService.exportWithdrawals(req.user.id, req.user.role, filters, format, res);
    }

    @Get('withdrawals/:id/receipt')
    getWithdrawalReceipt(@Request() req, @Param('id') id: string) {
        return this.paymentsService.getWithdrawalReceipt(req.user.id, req.user.role, id);
    }

    @Get('admin/withdrawals/export')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'EXPORT_FINANCIALS')
    async adminExportWithdrawals(
        @Request() req,
        @Query() filters: any,
        @Res() res: Response,
    ) {
        const format = (filters?.format === 'csv' ? 'csv' : 'xlsx') as 'xlsx' | 'csv';
        return this.paymentsService.exportWithdrawals(req.user.id, req.user.role, filters, format, res);
    }

    @Get('admin/withdrawals/:id/preview')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    previewWithdrawal(@Param('id') id: string) {
        return this.paymentsService.previewWithdrawal(id);
    }

    @Get('admin/withdrawals/:id/stripe-status')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getWithdrawalStripeStatus(@Param('id') id: string) {
        return this.paymentsService.getWithdrawalStripeStatus(id);
    }

    @Post('admin/withdrawals/:id/process')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    processWithdrawal(
        @Request() req,
        @Param('id') id: string,
        @Body() body: { action: 'APPROVE' | 'REJECT'; notes?: string; adminSignature?: string; adminName?: string; adminEmail?: string; method?: string }
    ) {
        const { ip } = getAuditContext(req);
        return this.paymentsService.processWithdrawalRequest(
            req.user.id, 
            id, 
            body.action, 
            body.notes,
            body.adminSignature,
            body.adminName,
            body.adminEmail,
            body.method,
            ip,
        );
    }

    @Post('admin/withdrawals/:id/approve')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    approveWithdrawal(
        @Request() req,
        @Param('id') id: string,
        @Body() body: { notes?: string; adminSignature?: string; adminName?: string; adminEmail?: string },
    ) {
        const { ip } = getAuditContext(req);
        return this.paymentsService.approveWithdrawal(req.user.id, id, { ...body, ip });
    }

    @Post('admin/withdrawals/:id/reject')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    rejectWithdrawal(
        @Request() req,
        @Param('id') id: string,
        @Body() body: { notes: string; adminSignature: string; adminName?: string; adminEmail?: string },
    ) {
        const { ip } = getAuditContext(req);
        return this.paymentsService.rejectWithdrawal(req.user.id, id, { ...body, ip });
    }

    @Post('admin/withdrawals/:id/complete')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    completeWithdrawal(
        @Request() req,
        @Param('id') id: string,
        @Body() body: { notes: string; adminSignature: string; adminName?: string; adminEmail?: string; idempotencyKey?: string },
    ) {
        const { ip } = getAuditContext(req);
        return this.paymentsService.completeWithdrawal(req.user.id, id, { ...body, ip });
    }

    @Post('admin/withdrawals/:id/release')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    releaseWithdrawal(
        @Request() req,
        @Param('id') id: string,
        @Body() body: { notes: string; adminSignature: string; adminName?: string; adminEmail?: string; idempotencyKey?: string },
    ) {
        const { ip } = getAuditContext(req);
        return this.paymentsService.releaseWithdrawalFunds(req.user.id, id, { ...body, ip });
    }

    @Get('admin/withdrawal-settings')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getWithdrawalSettings() {
        return this.paymentsService.getWithdrawalLimits();
    }

    @Put('admin/withdrawal-settings')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    updateWithdrawalSettings(@Request() req, @Body() body: { min: number; max: number }) {
        return this.paymentsService.updateWithdrawalLimits(req.user.id, body);
    }

    // --- Admin Financial Hub Endpoints ---

    @Get('admin/kpi-breakdown')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getKpiBreakdown(@Query() filters: {
        metric?: string;
        startDate?: string;
        endDate?: string;
        includedCursor?: string;
        excludedCursor?: string;
        limit?: number;
    }) {
        return this.adminFinancialService.getKpiBreakdown(filters);
    }

    @Get('admin/financials')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getAdminFinancials(@Query() filters: any) {
        return this.paymentsService.getAdminFinancials(filters);
    }

    @Get('admin/financial-feed')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getUnifiedFinancialFeed(@Query() filters: any) {
        return this.paymentsService.getUnifiedFinancialFeed(filters);
    }

    @Get('admin/order-financial-timeline/:orderId')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getOrderFinancialTimeline(@Param('orderId') orderId: string) {
        return this.paymentsService.getOrderFinancialTimeline(orderId);
    }

    @Get('admin/financial-feed/export')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    exportUnifiedFinancialFeed(@Query() filters: any) {
        return this.paymentsService.exportUnifiedFinancialFeed(filters);
    }

    @Get('admin/financials/export')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    exportFinancialTransactions(@Query() filters: any) {
        return this.paymentsService.exportFinancialTransactions(filters);
    }

    @Post('admin/manual-payout')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit') // Note: Guard still enforces SUPER_ADMIN for sensitive logic if needed
    sendManualPayout(@Request() req, @Body() dto: AdminManualPayoutDto) {
        return this.paymentsService.sendManualPayout(req.user.id, dto);
    }

    @Post('admin/verify-bank-details')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    verifyBankDetails(
        @Request() req,
        @Body() body: { targetId: string; role: 'CUSTOMER' | 'VENDOR' }
    ) {
        return this.paymentsService.adminVerifyBankDetails(req.user.id, body.targetId, body.role);
    }

    // --- Admin Financial Accounting APIs ---

    @Get('admin/seller-accounts')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getSellerAccounts(@Query() filters: any) {
        return this.adminFinancialService.getSellerAccounts(filters);
    }

    @Get('admin/agent-finance')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getAgentFinance() {
        return this.adminFinancialService.getAgentFinanceSummary();
    }

    @Get('admin/customer-accounts')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getCustomerAccounts(@Query() filters: any) {
        return this.adminFinancialService.getCustomerAccounts(filters);
    }

    @Get('admin/financial-refunds')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getFinancialRefunds(@Query() filters: any) {
        return this.adminFinancialService.getFinancialRefunds(filters);
    }

    @Get('admin/financial-penalties')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getFinancialPenalties(@Query() filters: any) {
        return this.adminFinancialService.getFinancialPenalties(filters);
    }

    @Get('admin/settlement/summary')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getSettlementSummary() {
        return this.adminFinancialService.getSettlementSummary();
    }

    @Get('admin/settlement/history')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getSettlementHistory(@Query('limit') limit?: string) {
        return this.adminFinancialService.getSettlementHistory(limit ? Number(limit) : 5);
    }

    @Post('admin/settlement/run')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    runSettlement(
        @Request() req,
        @Body() body: { notes?: string; reason: string; adminSignature?: string; adminName?: string },
    ) {
        return this.adminFinancialService.runSettlement(req.user.id, body, getAuditContext(req));
    }

    @Get('admin/shipping-company-obligations')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getShippingCompanyObligations(@Query() filters: any) {
        return this.adminFinancialService.getShippingCompanyObligations(filters);
    }

    @Post('admin/shipping-company-obligations/settle')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    recordShippingCompanySettlement(
        @Request() req,
        @Body() body: { obligationId: string; amount: number; note?: string },
    ) {
        return this.adminFinancialService.recordShippingCompanySettlement(req.user.id, body);
    }

    @Get('admin/financial-adjustments')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getFinancialAdjustments(@Query() filters: any) {
        return this.adminFinancialService.getFinancialAdjustments(filters);
    }

    @Post('admin/financial-adjustments')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    createFinancialAdjustment(@Request() req, @Body() body: CreateFinancialAdjustmentDto) {
        return this.adminFinancialService.createFinancialAdjustment(req.user.id, body);
    }

    @Get('admin/financial-audit')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getFinancialAudit(@Query() filters: any) {
        return this.adminFinancialService.getFinancialAudit(filters);
    }

    @Get('admin/platform-reconciliation')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    listPlatformReconciliations(@Request() req) {
        return this.adminFinancialService.listPlatformReconciliations(req.user?.role);
    }

    @Post('admin/platform-reconciliation')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    createPlatformReconciliation(@Request() req, @Body() body: CreatePlatformReconciliationDto) {
        return this.adminFinancialService.createPlatformReconciliation(req.user.id, req.user?.role, body);
    }

    @Get('admin/accounting-reports/:reportId')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    async getAccountingReport(
        @Request() req,
        @Param('reportId') reportId: string,
        @Query() filters: Record<string, unknown>,
        @Res({ passthrough: true }) res: Response,
    ) {
        const format = String(filters?.format || '').toLowerCase();
        if (format === 'csv' || format === 'xlsx' || format === 'pdf') {
            await this.adminFinancialService.assertCanExportFinancialReports(req.user.id, req.user.role);
            return this.accountingReportsService.writeExport(reportId, filters, format, res);
        }
        if (String(filters?.full || '') === '1') {
            await this.adminFinancialService.assertCanExportFinancialReports(req.user.id, req.user.role);
            return this.accountingReportsService.getReport(reportId, filters, true);
        }
        return this.accountingReportsService.getReport(reportId, filters, false);
    }

    @Get('admin/financial-reports/:reportId')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    async getFinancialReport(
        @Request() req,
        @Param('reportId') reportId: string,
        @Query() filters: any,
        @Res({ passthrough: true }) res: Response,
    ) {
        const format = String(filters?.format || '').toLowerCase();
        if (format === 'csv' || format === 'xlsx' || format === 'pdf') {
            // Export requires EXPORT_FINANCIALS or EXPORT_REPORTS (checked via nested actions)
            await this.adminFinancialService.assertCanExportFinancialReports(
                req.user.id,
                req.user.role,
            );
            return this.adminFinancialService.exportFinancialReportFile(
                reportId,
                filters,
                format as 'csv' | 'xlsx' | 'pdf',
                res,
            );
        }
        return this.adminFinancialService.getFinancialReport(reportId, filters);
    }

    @Get('admin/financial-settings')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'view')
    getFinancialSettings() {
        return this.adminFinancialService.getFinancialSettings();
    }

    @Put('admin/financial-settings')
    @UseGuards(PermissionsGuard)
    @Permissions('billing', 'edit')
    updateFinancialSettings(@Request() req, @Body() body: Record<string, unknown>) {
        return this.adminFinancialService.updateFinancialSettings(req.user.id, body, getAuditContext(req));
    }
}
