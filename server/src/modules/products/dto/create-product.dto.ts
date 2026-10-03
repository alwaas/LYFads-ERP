import {
  IsString,
  IsOptional,
  IsEnum,
  IsDecimal,
} from 'class-validator';
import { Transform } from 'class-transformer';

import { ProductStatus } from '@prisma/client';

export class CreateProductDto {
  @IsString()
  sku!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== '' ? String(value) : undefined,
  )
  @IsDecimal()
  purchasePrice?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== '' ? String(value) : undefined,
  )
  @IsDecimal()
  sellingPrice?: string;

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
  reorderLevel?: string;

  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @IsOptional()
  @IsString()
  tenantId?: string;
}

