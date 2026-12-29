import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { DailyWorkReportsService } from './daily-work-reports.service';
import { PrismaService } from '../../database';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('DailyWorkReportsService', () => {
  let service: DailyWorkReportsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      employee: { findUnique: jest.fn() },
      dailyWorkReport: { findFirst: jest.fn(), create: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DailyWorkReportsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<DailyWorkReportsService>(DailyWorkReportsService);
  });

  it('should force caller own employeeId when role is EMPLOYEE', async () => {
    prisma.employee.findUnique
      .mockResolvedValueOnce({ id: 'emp-self', userId: 'u-self', tenantId: 'tenant-1' })
      .mockResolvedValueOnce({ id: 'emp-self', userId: 'u-self', tenantId: 'tenant-1', user: {} });
    prisma.dailyWorkReport.findFirst.mockResolvedValue(null);
    prisma.dailyWorkReport.create.mockResolvedValue({
      id: 'dwr-1',
      employeeId: 'emp-self',
      todayWork: 'Completed tests',
    });

    const dto = {
      employeeId: 'someone-else',
      reportDate: '2026-10-01',
      todayWork: 'Completed tests',
      hoursWorked: 8,
    } as any;

    const result = await service.create(dto, 'tenant-1', {
      id: 'u-self',
      role: UserRole.EMPLOYEE,
    } as any);

    expect(dto.employeeId).toBe('emp-self');
    expect(result.employeeId).toBe('emp-self');
  });

  it('should reject duplicate daily report for the same employee and date', async () => {
    prisma.employee.findUnique.mockResolvedValue({ id: 'emp-1', tenantId: 'tenant-1' });
    prisma.dailyWorkReport.findFirst.mockResolvedValue({ id: 'dwr-dup' });

    await expect(
      service.create(
        { employeeId: 'emp-1', reportDate: '2026-10-01', todayWork: 'Work', hoursWorked: 8 } as any,
        'tenant-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('should block creating report for employee in a different tenant', async () => {
    prisma.employee.findUnique.mockResolvedValue({ id: 'emp-x', tenantId: 'other-t' });

    await expect(
      service.create(
        { employeeId: 'emp-x', reportDate: '2026-10-01', todayWork: 'Work', hoursWorked: 8 } as any,
        'tenant-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should throw NotFoundException if EMPLOYEE profile does not exist', async () => {
    prisma.employee.findUnique.mockResolvedValue(null);

    await expect(
      service.create(
        { reportDate: '2026-10-01', todayWork: 'Work', hoursWorked: 8 } as any,
        'tenant-1',
        { id: 'u-no-emp', role: UserRole.EMPLOYEE } as any,
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
