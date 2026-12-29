import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TimesheetsService } from './timesheets.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('TimesheetsService', () => {
  let service: TimesheetsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      employee: { findUnique: jest.fn() },
      timesheet: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TimesheetsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<TimesheetsService>(TimesheetsService);
  });

  it('should create timesheet entry for valid tenant employee', async () => {
    prisma.employee.findUnique.mockResolvedValue({
      id: 'emp-1',
      userId: 'u-1',
      tenantId: 'tenant-1',
    });
    prisma.timesheet.create.mockResolvedValue({ id: 'ts-1', hours: '6.5' });

    const ts = await service.create(
      { employeeId: 'emp-1', workDate: '2026-10-01', hours: 6.5, description: 'API testing' } as any,
      'tenant-1',
    );
    expect(ts.id).toBe('ts-1');
  });

  it('should block creating timesheet for employee in another tenant', async () => {
    prisma.employee.findUnique.mockResolvedValue({ id: 'emp-x', tenantId: 'other-t' });

    await expect(
      service.create({ employeeId: 'emp-x', workDate: '2026-10-01', hours: 4 } as any, 'tenant-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should throw NotFoundException if employee does not exist', async () => {
    prisma.employee.findUnique.mockResolvedValue(null);

    await expect(
      service.create({ employeeId: 'missing', workDate: '2026-10-01', hours: 4 } as any, 'tenant-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
