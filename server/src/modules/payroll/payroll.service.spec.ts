import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PayrollService } from './payroll.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('PayrollService', () => {
  let service: PayrollService;
  let prisma: any;
  let activityLogsService: any;

  beforeEach(async () => {
    prisma = {
      employee: { findUnique: jest.fn() },
      payroll: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    activityLogsService = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PayrollService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: activityLogsService },
      ],
    }).compile();

    service = module.get<PayrollService>(PayrollService);
  });

  it('should create monthly payroll record with statutory fields for tenant employee', async () => {
    prisma.employee.findUnique.mockResolvedValue({
      id: 'emp-1',
      userId: 'u-1',
      tenantId: 'tenant-1',
    });
    prisma.payroll.findFirst.mockResolvedValue(null);
    prisma.payroll.create.mockResolvedValue({
      id: 'pay-1',
      employeeId: 'emp-1',
      netSalary: '4200',
      employee: { userId: 'u-1' },
    });

    const result = await service.create(
      {
        employeeId: 'emp-1',
        month: 10,
        year: 2026,
        basicSalary: 4000,
        hra: 1000,
        pf: 480,
        esi: 30,
        tds: 290,
        netSalary: 4200,
      } as any,
      'tenant-1',
    );

    expect(result.id).toBe('pay-1');
    expect(prisma.payroll.create).toHaveBeenCalled();
  });

  it('should block creating payroll for an employee in another tenant', async () => {
    prisma.employee.findUnique.mockResolvedValue({
      id: 'emp-x',
      tenantId: 'other-tenant',
    });

    await expect(
      service.create({ employeeId: 'emp-x', month: 10, year: 2026, basicSalary: 1000, netSalary: 1000 } as any, 'tenant-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should throw ConflictException if payroll already exists for employee/month/year', async () => {
    prisma.employee.findUnique.mockResolvedValue({ id: 'emp-1', tenantId: 'tenant-1' });
    prisma.payroll.findFirst.mockResolvedValue({ id: 'existing-pay' });

    await expect(
      service.create({ employeeId: 'emp-1', month: 10, year: 2026, basicSalary: 1000, netSalary: 1000 } as any, 'tenant-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('should reject findOne when payroll belongs to another tenant', async () => {
    prisma.payroll.findUnique.mockResolvedValue({ id: 'pay-x', tenantId: 'other-tenant' });

    await expect(service.findOne('pay-x', 'tenant-1')).rejects.toThrow(ForbiddenException);
  });

  it('should throw NotFoundException if payroll record is missing', async () => {
    prisma.payroll.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing', 'tenant-1')).rejects.toThrow(NotFoundException);
  });

  it('should approve payroll and transition status to PAID', async () => {
    prisma.payroll.findUnique.mockResolvedValue({
      id: 'pay-1',
      tenantId: 'tenant-1',
      month: 10,
      year: 2026,
      employee: { userId: 'u-1' },
    });
    prisma.payroll.update.mockResolvedValue({
      id: 'pay-1',
      status: 'PAID',
    });

    const updated = await service.approve('pay-1', 'tenant-1', 'admin-1');
    expect(updated.status).toBe('PAID');
    expect(prisma.payroll.update).toHaveBeenCalledWith({
      where: { id: 'pay-1' },
      data: expect.objectContaining({ status: 'PAID' }),
    });
  });
});
