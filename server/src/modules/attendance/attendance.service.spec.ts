import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AttendanceService } from './attendance.service';
import { PrismaService } from '../../database';

describe('AttendanceService', () => {
  let service: AttendanceService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      employee: { findUnique: jest.fn() },
      attendance: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<AttendanceService>(AttendanceService);
  });

  it('should prevent EMPLOYEE from checking in on behalf of another employee', async () => {
    prisma.employee.findUnique.mockResolvedValue({
      id: 'emp-other',
      userId: 'u-other',
      tenantId: 'tenant-1',
    });

    await expect(
      service.checkIn({ employeeId: 'emp-other' } as any, 'tenant-1', {
        id: 'u-self',
        role: UserRole.EMPLOYEE,
      } as any),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should throw ConflictException on duplicate check-in on the same day', async () => {
    prisma.employee.findUnique.mockResolvedValue({
      id: 'emp-1',
      userId: 'u-1',
      tenantId: 'tenant-1',
    });
    prisma.attendance.findFirst.mockResolvedValue({ id: 'att-today' });

    await expect(
      service.checkIn({ employeeId: 'emp-1' } as any, 'tenant-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('should calculate working hours accurately on check-out', async () => {
    const checkIn = new Date(Date.now() - 8.5 * 60 * 60 * 1000);
    const checkOut = new Date();

    prisma.employee.findUnique.mockResolvedValue({
      id: 'emp-1',
      userId: 'u-1',
      tenantId: 'tenant-1',
    });
    prisma.attendance.findFirst.mockResolvedValue({
      id: 'att-1',
      checkIn,
      checkOut: null,
    });
    prisma.attendance.update.mockResolvedValue({
      id: 'att-1',
      checkIn,
      checkOut,
    });

    const result = await service.checkOut('emp-1', 'tenant-1');

    expect(result.workingHours).toBe(8.5);
    expect(result.workingHoursFormatted).toContain('8h 30m');
  });

  it('should throw NotFoundException if check-out attempted without check-in', async () => {
    prisma.employee.findUnique.mockResolvedValue({
      id: 'emp-1',
      userId: 'u-1',
      tenantId: 'tenant-1',
    });
    prisma.attendance.findFirst.mockResolvedValue(null);

    await expect(service.checkOut('emp-1', 'tenant-1')).rejects.toThrow(NotFoundException);
  });

  it('should filter todayAttendance to own employeeId for EMPLOYEE role', async () => {
    prisma.employee.findUnique.mockResolvedValue({ id: 'emp-self' });
    prisma.attendance.findMany.mockResolvedValue([
      { id: 'att-1', checkIn: new Date(), checkOut: null },
    ]);

    const rows = await service.todayAttendance('tenant-1', {
      id: 'u-self',
      role: UserRole.EMPLOYEE,
    } as any);

    expect(prisma.attendance.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
          employeeId: 'emp-self',
        }),
      }),
    );
    expect(rows[0].workingHoursFormatted).toContain('In Progress');
  });
});
