import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { LeavesService } from './leaves.service';
import { PrismaService } from '../../database';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('LeavesService', () => {
  let service: LeavesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      employee: { findUnique: jest.fn() },
      leave: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeavesService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<LeavesService>(LeavesService);
  });

  it('should enforce self employeeId when caller has EMPLOYEE role', async () => {
    prisma.employee.findUnique
      .mockResolvedValueOnce({ id: 'emp-self', userId: 'u-self', tenantId: 'tenant-1' })
      .mockResolvedValueOnce({ id: 'emp-self', userId: 'u-self', tenantId: 'tenant-1' });
    prisma.leave.findFirst.mockResolvedValue(null);
    prisma.leave.create.mockResolvedValue({
      id: 'leave-1',
      employeeId: 'emp-self',
      leaveType: 'CASUAL',
    });

    const dto = {
      employeeId: 'someone-else',
      leaveType: 'CASUAL',
      reason: 'Family event',
      startDate: '2026-11-10',
      endDate: '2026-11-12',
    } as any;

    const result = await service.create(dto, 'tenant-1', {
      id: 'u-self',
      role: UserRole.EMPLOYEE,
    } as any);

    expect(dto.employeeId).toBe('emp-self');
    expect(result.employeeId).toBe('emp-self');
  });

  it('should throw ConflictException when endDate is earlier than startDate', async () => {
    prisma.employee.findUnique.mockResolvedValue({ id: 'emp-1', tenantId: 'tenant-1' });

    await expect(
      service.create(
        {
          employeeId: 'emp-1',
          leaveType: 'SICK',
          reason: 'Fever',
          startDate: '2026-11-15',
          endDate: '2026-11-10',
        } as any,
        'tenant-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('should throw ConflictException when overlapping pending/approved leave exists', async () => {
    prisma.employee.findUnique.mockResolvedValue({ id: 'emp-1', tenantId: 'tenant-1' });
    prisma.leave.findFirst.mockResolvedValue({ id: 'overlap-1' });

    await expect(
      service.create(
        {
          employeeId: 'emp-1',
          leaveType: 'EARNED',
          reason: 'Vacation',
          startDate: '2026-11-10',
          endDate: '2026-11-12',
        } as any,
        'tenant-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('should throw ForbiddenException when updating another employees leave as EMPLOYEE', async () => {
    prisma.leave.findUnique.mockResolvedValue({
      id: 'leave-other',
      employeeId: 'emp-other',
      tenantId: 'tenant-1',
    });
    prisma.employee.findUnique.mockResolvedValue({ id: 'emp-self' });

    await expect(
      service.update('leave-other', { reason: 'Edit' } as any, 'tenant-1', {
        id: 'u-self',
        role: UserRole.EMPLOYEE,
      } as any),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should throw NotFoundException if leave does not exist on update', async () => {
    prisma.leave.findUnique.mockResolvedValue(null);

    await expect(service.update('missing', {} as any, 'tenant-1')).rejects.toThrow(
      NotFoundException,
    );
  });
});
