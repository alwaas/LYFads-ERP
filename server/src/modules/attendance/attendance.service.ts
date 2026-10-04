import {
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../../database';
import { CreateAttendanceDto } from './dto/create-attendance.dto';
import { AttendanceHistoryDto } from './dto/attendance-history.dto';
import { Prisma, UserRole } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/types/auth-user.type';

function attachWorkingHours<T extends { checkIn: Date | null; checkOut: Date | null }>(record: T) {
  const checkInTime = record.checkIn ? new Date(record.checkIn).getTime() : null;
  const checkOutTime = record.checkOut ? new Date(record.checkOut).getTime() : null;
  let workingHours: number | null = null;
  let workingHoursFormatted = '-';

  if (checkInTime && checkOutTime && checkOutTime >= checkInTime) {
    const diffMs = checkOutTime - checkInTime;
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const totalDecimal = +(diffMs / (1000 * 60 * 60)).toFixed(1);
    workingHours = totalDecimal;
    workingHoursFormatted = `${hours}h ${mins}m (${totalDecimal} hrs)`;
  } else if (checkInTime && !checkOutTime) {
    const elapsedMs = Math.max(0, Date.now() - checkInTime);
    const hours = Math.floor(elapsedMs / (1000 * 60 * 60));
    const mins = Math.floor((elapsedMs % (1000 * 60 * 60)) / (1000 * 60));
    const totalDecimal = +(elapsedMs / (1000 * 60 * 60)).toFixed(1);
    workingHours = totalDecimal;
    workingHoursFormatted = `${hours}h ${mins}m (In Progress)`;
  }

  return {
    ...record,
    workingHours,
    workingHoursFormatted,
  };
}

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  async checkIn(
    dto: CreateAttendanceDto,
    userTenantId: string,
    user?: AuthenticatedUser,
  ) {
    const employee = await this.prisma.employee.findUnique({
      where: {
        id: dto.employeeId,
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found.');
    }

    // Verify employee belongs to the same tenant
    if (employee.tenantId !== userTenantId) {
      throw new ForbiddenException('Access denied to this employee');
    }

    // Role-based check: Employee can only check in for themselves
    if (user && user.role === UserRole.EMPLOYEE) {
      const callerUserId = user.id || user.userId;
      if (employee.userId !== callerUserId) {
        throw new ForbiddenException('Employees can only check in for themselves.');
      }
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const existing = await this.prisma.attendance.findFirst({
      where: {
        employeeId: dto.employeeId,
        tenantId: userTenantId,
        date: {
          gte: today,
        },
      },
    });

    if (existing) {
      throw new ConflictException('Already checked in today.');
    }

    const created = await this.prisma.attendance.create({
      data: {
        employeeId: dto.employeeId,
        date: new Date(),
        checkIn: new Date(),
        remarks: dto.remarks,
        tenantId: userTenantId,
      },
      include: {
        employee: {
          include: {
            user: {
              select: {
                fullName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    return attachWorkingHours(created);
  }

  async checkOut(
    employeeId: string,
    userTenantId: string,
    user?: AuthenticatedUser,
  ) {
    const employee = await this.prisma.employee.findUnique({
      where: {
        id: employeeId,
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found.');
    }

    // Verify employee belongs to the same tenant
    if (employee.tenantId !== userTenantId) {
      throw new ForbiddenException('Access denied to this employee');
    }

    // Role-based check: Employee can only check out for themselves
    if (user && user.role === UserRole.EMPLOYEE) {
      const callerUserId = user.id || user.userId;
      if (employee.userId !== callerUserId) {
        throw new ForbiddenException('Employees can only check out for themselves.');
      }
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const attendance = await this.prisma.attendance.findFirst({
      where: {
        employeeId,
        tenantId: userTenantId,
        date: {
          gte: today,
        },
      },
    });

    if (!attendance) {
      throw new NotFoundException('Check-in not found for today.');
    }

    if (attendance.checkOut) {
      throw new ConflictException('Already checked out today.');
    }

    const attendanceRecord = await this.prisma.attendance.update({
      where: {
        id: attendance.id,
      },
      data: {
        checkOut: new Date(),
      },
      include: {
        employee: {
          include: {
            user: {
              select: {
                fullName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    return attachWorkingHours(attendanceRecord);
  }

  async todayAttendance(userTenantId: string, user?: AuthenticatedUser) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let employeeFilter: string | undefined;

    if (user && user.role === UserRole.EMPLOYEE) {
      const callerUserId = user.id || user.userId;
      const employee = await this.prisma.employee.findUnique({
        where: { userId: callerUserId },
        select: { id: true },
      });
      employeeFilter = employee?.id ?? 'none';
    }

    const records = await this.prisma.attendance.findMany({
      where: {
        tenantId: userTenantId,
        date: {
          gte: today,
        },
        ...(employeeFilter ? { employeeId: employeeFilter } : {}),
      },
      include: {
        employee: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: {
        checkIn: 'asc',
      },
    });

    return records.map(attachWorkingHours);
  }

  async attendanceHistory(
    query: AttendanceHistoryDto,
    userTenantId: string,
    user?: AuthenticatedUser,
  ) {
    const { skip, limit } = query;

    let employeeFilter: string | undefined;

    if (user && user.role === UserRole.EMPLOYEE) {
      const callerUserId = user.id || user.userId;
      const employee = await this.prisma.employee.findUnique({
        where: { userId: callerUserId },
        select: { id: true },
      });
      employeeFilter = employee?.id ?? 'none';
    }

    const where: Prisma.AttendanceWhereInput = {
      tenantId: userTenantId,
      ...(employeeFilter ? { employeeId: employeeFilter } : {}),
      ...(query.search
        ? {
            employee: {
              user: {
                fullName: {
                  contains: query.search,
                  mode: Prisma.QueryMode.insensitive,
                },
              },
            },
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.attendance.findMany({
        where,
        skip,
        take: limit,
        include: {
          employee: {
            include: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  email: true,
                },
              },
            },
          },
        },
        orderBy: {
          date: 'desc',
        },
      }),
      this.prisma.attendance.count({
        where,
      }),
    ]);

    return {
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
      data: data.map(attachWorkingHours),
    };
  }
}

