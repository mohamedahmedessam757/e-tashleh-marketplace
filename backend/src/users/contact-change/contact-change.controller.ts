import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { getAuditContext } from '../../common/audit-context.util';
import { ContactChangeService } from './contact-change.service';
import {
    ContactChangeInitDto,
    ContactChangeProofDto,
    ContactChangeVerifyDto,
} from './contact-change.dto';

/** Bearer token of the current request == the session that must survive the change. */
function bearerToken(req: any): string | null {
    const header = req?.headers?.authorization;
    if (typeof header !== 'string') return null;
    const [scheme, token] = header.split(' ');
    return scheme?.toLowerCase() === 'bearer' && token ? token : null;
}

@Controller('users/profile/contact-change')
@UseGuards(JwtAuthGuard)
export class ContactChangeController {
    constructor(private readonly contactChangeService: ContactChangeService) {}

    @Post('proof')
    @Throttle({ default: { limit: 3, ttl: 60_000 } })
    async sendProof(@Req() req: any, @Body() body: ContactChangeProofDto) {
        const { ip, userAgent } = getAuditContext(req);
        return this.contactChangeService.sendProof(
            req.user.id || req.user.userId,
            body.field,
            body.language ?? 'ar',
            { ip, userAgent },
        );
    }

    @Post('init')
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    async init(@Req() req: any, @Body() body: ContactChangeInitDto) {
        const { ip, userAgent } = getAuditContext(req);
        return this.contactChangeService.init(
            req.user.id || req.user.userId,
            body.field,
            body.newValue,
            body.proofCode,
            { ip, userAgent },
        );
    }

    @Post('verify')
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    async verify(@Req() req: any, @Body() body: ContactChangeVerifyDto) {
        const { ip, userAgent } = getAuditContext(req);
        return this.contactChangeService.verify(
            req.user.id || req.user.userId,
            body.field,
            body.newValue,
            body.otp,
            { ip, userAgent, sessionToken: bearerToken(req) },
        );
    }
}
