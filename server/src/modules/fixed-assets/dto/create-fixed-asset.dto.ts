import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { DepreciationMethod } from '@prisma/client';

export class CreateFixedAssetDto {
  @IsNotEmpty()
  @IsString()
  assetCode: string;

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
  @IsNumber()
  @Min(0.01)
  cost: number;

  @IsOptional()
  @IsEnum(DepreciationMethod)
  depreciationMethod?: DepreciationMethod = DepreciationMethod.SLM;

  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  usefulLifeMonths: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  salvageValue?: number = 0;
}
