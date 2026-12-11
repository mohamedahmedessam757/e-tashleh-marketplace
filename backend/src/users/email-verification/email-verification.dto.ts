import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';

export class EmailVerificationSendDto {
    @IsOptional()
    @IsIn(['ar', 'en'])
    language?: 'ar' | 'en';
}

export class EmailVerificationConfirmDto {
    @IsString()
    @Length(6, 6)
    @Matches(/^\d{6}$/)
    code!: string;
}
