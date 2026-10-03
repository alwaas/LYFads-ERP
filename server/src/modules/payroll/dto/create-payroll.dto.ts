import {
  IsInt,
  IsOptional,
  IsString,
  IsDecimal,
  IsEnum,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { PayrollStatus } from '@prisma/client';

export class CreatePayrollDto {
  @IsString()
  employeeId: string;

  @Type(() => Number)
  @IsInt()
  month: number;

  @Type(() => Number)
  @IsInt()
  year: number;

  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : value,
  )
  @IsDecimal()
  basicSalary: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  totalHours?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  overtimeHours?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  overtimeAmount?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  hra?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  allowances?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  bonus?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  incentives?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  grossSalary?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  pf?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  esi?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  tds?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  deductions?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : undefined,
  )
  @IsDecimal()
  totalDeduction?: string;

  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : value,
  )
  @IsDecimal()
  netSalary: string;

  @IsOptional()
  @IsEnum(PayrollStatus)
  status?: PayrollStatus;

  @IsOptional()
  @IsString()
  payslipNo?: string;

  @IsOptional()
  @IsString()
  tenantId?: string;
}
