import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserRole } from '@prisma/client';
import { EmployeesService } from './employees.service';
import { PrismaService } from '../../database';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed-pw'),
  compare: jest.fn(),
}));

describe('EmployeesService', () => {
  let service: EmployeesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn(), create: jest.fn() },
      employee: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn() },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmployeesService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<EmployeesService>(EmployeesService);
  });

  it('should create user + employee profile atomically inside caller tenant', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.employee.findFirst.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: 'u-1', email: 'dev@co.test' });
    prisma.employee.create.mockResolvedValue({
      id: 'emp-1',
      employeeCode: 'EMP-009',
      userId: 'u-1',
      tenantId: 'tenant-1',
    });

    const res = await service.create(
      {
        fullName: 'Dev One',
        email: 'DEV@co.test',
        password: 'pw',
        role: UserRole.EMPLOYEE,
        employeeCode: 'EMP-009',
        department: 'Engineering',
      } as any,
      'tenant-1',
    );

    expect(bcrypt.hash).toHaveBeenCalled();
    expect(res.employeeCode).toBe('EMP-009');
  });

  it('should reject cross-tenant employee creation', async () => {
    await expect(
      service.create({ email: 'a@b.com', tenantId: 'other' } as any, 'tenant-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should reject duplicate email or duplicate employeeCode in tenant', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'existing-u' });
    await expect(
      service.create({ email: 'dup@co.test' } as any, 'tenant-1'),
    ).rejects.toThrow(ConflictException);

    prisma.user.findUnique.mockResolvedValue(null);
    prisma.employee.findFirst.mockResolvedValue({ id: 'existing-emp' });
    await expect(
      service.create({ email: 'ok@co.test', employeeCode: 'EMP-1' } as any, 'tenant-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('should enforce tenant isolation on findOne', async () => {
    prisma.employee.findUnique.mockResolvedValue({ id: 'emp-x', tenantId: 'other-t' });
    await expect(service.findOne('emp-x', 'tenant-1')).rejects.toThrow(ForbiddenException);

    prisma.employee.findUnique.mockResolvedValue(null);
    await expect(service.findOne('missing', 'tenant-1')).rejects.toThrow(NotFoundException);
  });
});
