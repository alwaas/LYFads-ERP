import { IsDecimal, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateInvoiceItemDto {
  @IsString()
  invoiceId: string;

  @IsString()
  description: string;

  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : value,
  )
  @IsDecimal()
  quantity: string;

  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : value,
  )
  @IsDecimal()
  unitPrice: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  taxRate?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  taxAmount?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  discount?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  lineTotal?: string;

  @IsOptional()
  @IsString()
  tenantId?: string;
}
