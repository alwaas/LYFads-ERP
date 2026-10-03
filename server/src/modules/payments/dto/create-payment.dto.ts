import {
  IsString,
  IsOptional,
  IsDecimal,
  IsDateString,
  IsEnum,
} from 'class-validator';
import { Transform } from 'class-transformer';

import { PaymentMethod } from '@prisma/client';

export class CreatePaymentDto {
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsString()
  invoiceId?: string;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsString()
  clientId?: string;

  @Transform(({ value }) =>
    value !== undefined && value !== null ? String(value) : value,
  )
  @IsDecimal()
  amount!: string;

  @IsDateString()
  paymentDate!: string;

  @IsOptional()
  @IsEnum(PaymentMethod)
  method?: PaymentMethod;

  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @IsOptional()
  @IsString()
  referenceNo?: string;

  @IsOptional()
  @IsString()
  remarks?: string;
}

