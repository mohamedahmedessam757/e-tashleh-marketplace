import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { getAuditContext } from '../../common/audit-context.util';
import { PhoneVerificationService } from './phone-verification.service';
import {
    EmailVerificationConfirmDto,
    EmailVerificationSendDto,
} from '../email-verification/email-verification.dto';

@Controller('users/profile/phone-verification')
@UseGuards(JwtAuthGuard)
export class PhoneVerificationController {
    constructor(private readonly service: PhoneVerificationService) {}

    @Post('send')
    @Throttle({ default: { limit: 3, ttl: 60_000 } })
    async send(@Req() req: any, @Body() body: EmailVerificationSendDto) {
        return this.service.send(req.user.id || req.user.userId, body?.language ?? 'ar', getAuditContext(req));
    }

    @Post('confirm')
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    async confirm(@Req() req: any, @Body() body: EmailVerificationConfirmDto) {
        return this.service.confirm(req.user.id || req.user.userId, body.code, getAuditContext(req));
    }
}
