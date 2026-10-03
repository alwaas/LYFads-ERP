import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class DisposeFixedAssetDto {
  @IsNotEmpty()
  @Type(() => Date)
  disposalDate: Date;

  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  salePrice: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
