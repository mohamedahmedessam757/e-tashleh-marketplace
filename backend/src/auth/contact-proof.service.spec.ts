import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';
import { ContactProofService, ContactProofSubject } from './contact-proof.service';
import { OtpPurpose } from './otp-purpose';

const verifiedUser: ContactProofSubject = {
    id: 'u1',
    role: 'CUSTOMER',
    name: 'Sara',
    email: 'sara@example.com',
    phone: '+966500000001',
    emailVerifiedAt: new Date(),
    phoneVerifiedAt: new Date(),
};

function build(sent = true) {
    const otp = {
        issueAndSend: jest.fn(async () => ({ sent, channel: 'email', expiresInMinutes: 3 })),
        verify: jest.fn(async () => ({ verified: true })),
    };
    return { service: new ContactProofService(otp as any), otp };
}

describe('ContactProofService', () => {
    beforeEach(() => jest.clearAllMocks());

    it('phone change -> proof goes to the verified EMAIL on file', async () => {
        const { service, otp } = build();
        const res = await service.send(verifiedUser, 'phone');
        expect(res.channel).toBe('email');
        expect(otp.issueAndSend).toHaveBeenCalledWith(
            expect.objectContaining({
                channel: 'email',
                purpose: OtpPurpose.CONTACT_CHANGE_PROOF,
                email: 'sara@example.com',
                phone: undefined,
            }),
        );
    });

    it('email change -> proof goes to the verified PHONE on file via WhatsApp', async () => {
        const { service, otp } = build();
        const res = await service.send(verifiedUser, 'email');
        expect(res.channel).toBe('whatsapp');
        expect(otp.issueAndSend).toHaveBeenCalledWith(
            expect.objectContaining({
                channel: 'whatsapp',
                purpose: OtpPurpose.CONTACT_CHANGE_PROOF,
                phone: '+966500000001',
                email: undefined,
            }),
        );
    });

    it('refuses a phone change when the email was never verified', async () => {
        const { service, otp } = build();
        await expect(
            service.send({ ...verifiedUser, emailVerifiedAt: null }, 'phone'),
        ).rejects.toMatchObject({
            response: expect.objectContaining({ code: 'CONTACT_PROOF_EMAIL_NOT_VERIFIED' }),
        });
        expect(otp.issueAndSend).not.toHaveBeenCalled();
    });

    it('refuses an email change when the phone was never verified', async () => {
        const { service, otp } = build();
        await expect(
            service.send({ ...verifiedUser, phoneVerifiedAt: null }, 'email'),
        ).rejects.toMatchObject({
            response: expect.objectContaining({ code: 'CONTACT_PROOF_PHONE_NOT_VERIFIED' }),
        });
        await expect(
            service.verify({ ...verifiedUser, phone: null }, 'email', '123456'),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(otp.issueAndSend).not.toHaveBeenCalled();
    });

    it('surfaces a send failure instead of pretending the code was sent', async () => {
        const { service } = build(false);
        await expect(service.send(verifiedUser, 'phone')).rejects.toMatchObject({
            response: expect.objectContaining({ code: 'CONTACT_PROOF_SEND_FAILED' }),
        });
    });

    it('verifies against the same channel/purpose the proof was sent on', async () => {
        const { service, otp } = build();
        await service.verify(verifiedUser, 'phone', '123456');
        expect(otp.verify).toHaveBeenCalledWith(
            expect.objectContaining({
                channel: 'email',
                purpose: OtpPurpose.CONTACT_CHANGE_PROOF,
                email: 'sara@example.com',
                code: '123456',
            }),
        );
    });
});
