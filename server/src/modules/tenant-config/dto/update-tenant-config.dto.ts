import { IsOptional, IsString, IsBoolean, IsObject } from 'class-validator';

export class UpdateTenantConfigDto {
  @IsOptional()
  @IsString()
  fiscalYearStart?: string;

  @IsOptional()
  @IsString()
  baseCurrency?: string;

  @IsOptional()
  @IsBoolean()
  allowNegativeStock?: boolean;

  @IsOptional()
  @IsObject()
  featureFlags?: Record<string, boolean>;
}
