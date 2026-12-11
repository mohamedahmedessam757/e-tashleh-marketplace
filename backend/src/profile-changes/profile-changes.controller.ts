import { Body, Controller, Get, Param, Post, Req, UseGuards, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ProfileChangesService } from './profile-changes.service';
import {
    RequestProfileChangeOtpDto,
    ResolveProfileChangeDto,
    SendNewContactOtpDto,
    SubmitProfileChangeDto,
} from './dto/profile-change.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { getAuditContext } from '../common/audit-context.util';

@Controller()
export class ProfileChangesController {
    constructor(private readonly profileChangesService: ProfileChangesService) {}

    /** Step 1: proof code to the OTHER verified channel. */
    @Post('users/profile/change-request/otp')
    @UseGuards(JwtAuthGuard)
    @Throttle({ default: { limit: 3, ttl: 60_000 } })
    requestOtp(@Req() req: any, @Body() dto: RequestProfileChangeOtpDto) {
        const { ip, userAgent } = getAuditContext(req);
        return this.profileChangesService.requestOtp(req.user.id, dto.field, dto.language ?? 'ar', {
            ip,
            userAgent,
        });
    }

    /** Step 2: verify the proof, then send an OTP to the NEW contact. */
    @Post('users/profile/change-request/new-contact')
    @UseGuards(JwtAuthGuard)
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    sendNewContactOtp(@Req() req: any, @Body() dto: SendNewContactOtpDto) {
        const { ip, userAgent } = getAuditContext(req);
        return this.profileChangesService.sendNewContactOtp(
            req.user.id,
            dto.field,
            dto.newValue,
            dto.proofCode,
            { ip, userAgent },
        );
    }

    /** Step 3: verify the NEW contact's OTP and raise the request for admin review. */
    @Post('users/profile/change-request')
    @UseGuards(JwtAuthGuard)
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    submitChangeRequest(@Req() req: any, @Body() dto: SubmitProfileChangeDto) {
        const { ip, userAgent } = getAuditContext(req);
        return this.profileChangesService.submitChangeRequest(
            req.user.id,
            dto.field,
            dto.newValue,
            dto.otp,
            { ip, userAgent },
        );
    }

    @Get('users/profile/change-requests/pending')
    @UseGuards(JwtAuthGuard)
    getMyPending(@Req() req: { user: { id: string } }) {
        return this.profileChangesService.getMyPending(req.user.id);
    }

    @Get('admin/profile-changes')
    @UseGuards(JwtAuthGuard, PermissionsGuard)
    @Permissions('users', 'view')
    getPendingForAdmin(@Query('search') search?: string) {
        return this.profileChangesService.getPendingForAdmin(search);
    }

    @Post('admin/profile-changes/:id/resolve')
    @UseGuards(JwtAuthGuard, PermissionsGuard)
    @Permissions('users', 'edit')
    resolveRequest(
        @Param('id') id: string,
        @Body() dto: ResolveProfileChangeDto,
        @Req() req: { user: { id: string } },
    ) {
        return this.profileChangesService.resolveRequest(
            id,
            dto.action,
            req.user.id,
            dto.rejectionReason,
        );
    }
}
