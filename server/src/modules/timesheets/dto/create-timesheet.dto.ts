import { IsDateString, IsDecimal, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateTimesheetDto {
  @IsString()
  employeeId: string;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsString()
  projectId?: string;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsString()
  taskId?: string;

  @IsDateString()
  workDate: Date;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsDateString()
  startTime?: Date;

  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsDateString()
  endTime?: Date;

  @Transform(({ value }) =>
    value !== undefined && value !== null && value !== ''
      ? String(value)
      : value,
  )
  @IsDecimal()
  hours: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  tenantId?: string;
}
