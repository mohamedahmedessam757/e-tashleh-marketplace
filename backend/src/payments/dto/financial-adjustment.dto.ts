import { Equals, IsBoolean, IsIn, IsNumber, IsOptional, IsPositive, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

/** Validated body for admin financial adjustments (credit/debit). */
export class CreateFinancialAdjustmentDto {
    @IsIn(['CREDIT', 'DEBIT'])
    type: 'CREDIT' | 'DEBIT';

    @IsNumber({ allowNaN: false, allowInfinity: false })
    @IsPositive()
    @Min(0.01)
    @Max(1_000_000)
    amount: number;

    @IsString()
    @MinLength(3)
    @MaxLength(500)
    reason: string;

    @IsOptional()
    @IsString()
    invoiceId?: string;

    @IsOptional()
    @IsString()
    orderId?: string;

    @IsOptional()
    @IsString()
    targetUserId?: string;

    @IsOptional()
    @IsString()
    targetStoreId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(8)
    currency?: string;
}

/** Platform profit correction. It never targets a customer or a store. */
export class CreatePlatformReconciliationDto {
    @IsIn(['CREDIT', 'DEBIT'])
    type: 'CREDIT' | 'DEBIT';

    @IsNumber({ allowNaN: false, allowInfinity: false })
    @IsPositive()
    @Min(0.01)
    @Max(1_000_000)
    amount: number;

    @IsString()
    @MinLength(10)
    @MaxLength(500)
    reason: string;

    @IsString()
    @MinLength(10)
    @MaxLength(1000)
    notes: string;

    @IsString()
    @MinLength(2)
    @MaxLength(120)
    signerName: string;

    @IsBoolean()
    @Equals(true)
    acknowledged: boolean;

    @IsString()
    @MinLength(8)
    @MaxLength(80)
    idempotencyKey: string;
}
