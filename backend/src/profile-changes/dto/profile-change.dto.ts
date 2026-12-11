import { IsIn, IsNotEmpty, IsOptional, IsString, Length, Matches } from 'class-validator';

export class RequestProfileChangeOtpDto {
    @IsIn(['email', 'phone'])
    field: 'email' | 'phone';

    @IsOptional()
    @IsIn(['ar', 'en'])
    language?: 'ar' | 'en';
}

export class SendNewContactOtpDto {
    @IsIn(['email', 'phone'])
    field: 'email' | 'phone';

    @IsString()
    @IsNotEmpty()
    newValue: string;

    /** 6-digit proof code sent to the merchant's OTHER verified channel. */
    @IsString()
    @Length(6, 6)
    @Matches(/^\d{6}$/)
    proofCode: string;
}

export class SubmitProfileChangeDto {
    @IsIn(['email', 'phone'])
    field: 'email' | 'phone';

    @IsString()
    @IsNotEmpty()
    newValue: string;

    /** OTP delivered to the NEW contact. */
    @IsString()
    @Length(4, 8)
    otp: string;
}

export class ResolveProfileChangeDto {
    @IsIn(['APPROVE', 'REJECT'])
    action: 'APPROVE' | 'REJECT';

    @IsOptional()
    @IsString()
    rejectionReason?: string;
}
