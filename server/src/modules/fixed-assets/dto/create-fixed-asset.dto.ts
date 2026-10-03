import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { DepreciationMethod } from '@prisma/client';

export class CreateFixedAssetDto {
  @IsOptional()
  @IsString()
  assetCode?: string;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsNotEmpty()
  @Type(() => Date)
  acquisitionDate: Date;

  @IsNotEmpty()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? Number(value)
      : value,
  )
  @IsNumber()
  @Min(0.01)
  cost: number;

  @IsOptional()
  @IsEnum(DepreciationMethod)
  depreciationMethod?: DepreciationMethod = DepreciationMethod.SLM;

  @IsNotEmpty()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? Number(value)
      : value,
  )
  @IsNumber()
  @Min(1)
  usefulLifeMonths: number;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? Number(value)
      : 0,
  )
  @IsNumber()
  @Min(0)
  salvageValue?: number = 0;

  @IsOptional()
  @IsString()
  tenantId?: string;
}
