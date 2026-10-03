import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { LeaveType } from '@prisma/client';

export class CreateLeaveDto {
  @IsString()
  employeeId: string;

  @IsEnum(LeaveType)
  leaveType: LeaveType;

  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsDateString()
  startDate: string;

  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsDateString()
  endDate: string;

  @IsString()
  reason: string;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsString()
  remarks?: string;

  @IsOptional()
  @IsString()
  tenantId?: string;
}
