import {
  IsArray,
  IsDateString,
  IsDecimal,
  IsEnum,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { InvoiceStatus } from '@prisma/client';

export class CreateInvoiceItemDto {
  @IsString()
  description: string;

  @Transform(({ value }) =>
    value !== undefined && value !== null ? String(value) : value,
  )
  @IsDecimal()
  quantity: string;

  @Transform(({ value }) =>
    value !== undefined && value !== null ? String(value) : value,
  )
  @IsDecimal()
  unitPrice: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== '' ? String(value) : undefined,
  )
  @IsDecimal()
  taxRate?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== '' ? String(value) : undefined,
  )
  @IsDecimal()
  taxAmount?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== '' ? String(value) : undefined,
  )
  @IsDecimal()
  discount?: string;
}

export class CreateInvoiceDto {
  @IsString()
  clientId: string;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsString()
  projectId?: string;

  @IsDateString()
  issueDate: string;

  @IsDateString()
  dueDate: string;

  @IsOptional()
  @IsEnum(InvoiceStatus)
  status?: InvoiceStatus;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceItemDto)
  items: CreateInvoiceItemDto[];
}

