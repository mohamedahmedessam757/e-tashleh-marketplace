import { IsIn, IsOptional, IsString, Length, Matches, MinLength, MaxLength } from 'class-validator';

export class ContactChangeProofDto {
    @IsIn(['email', 'phone'])
    field!: 'email' | 'phone';

    @IsOptional()
    @IsIn(['ar', 'en'])
    language?: 'ar' | 'en';
}

export class ContactChangeInitDto {
    @IsIn(['email', 'phone'])
    field!: 'email' | 'phone';

    @IsString()
    @MinLength(3)
    @MaxLength(254)
    newValue!: string;

    /** 6-digit code sent to the account's OTHER verified channel (step-up proof). */
    @IsString()
    @Length(6, 6)
    @Matches(/^\d{6}$/)
    proofCode!: string;
}

export class ContactChangeVerifyDto {
    @IsIn(['email', 'phone'])
    field!: 'email' | 'phone';

    @IsString()
    @MinLength(3)
    @MaxLength(254)
    newValue!: string;

    @IsString()
    @MinLength(4)
    @MaxLength(8)
    otp!: string;
}
