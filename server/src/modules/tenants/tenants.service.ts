import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  async create(dto: CreateTenantDto, userId: string) {
    const existing = await this.prisma.tenant.findUnique({
      where: { slug: dto.slug },
    });

    if (existing) {
      throw new ConflictException('Tenant slug already exists');
    }

    if (dto.adminEmail) {
      const existingUser = await this.prisma.user.findUnique({
        where: { email: dto.adminEmail },
      });
      if (existingUser) {
        throw new ConflictException(
          `User with email "${dto.adminEmail}" already exists`,
        );
      }
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          maxUsers: dto.maxUsers ?? 15,
          maxStorage: dto.maxStorage ?? 2048,
        },
      });

      let adminUser: any = null;
      if (dto.adminEmail && dto.adminPassword) {
        const hashedPassword = await bcrypt.hash(dto.adminPassword, 10);
        adminUser = await tx.user.create({
          data: {
            fullName: dto.adminFullName || `${dto.name} Administrator`,
            email: dto.adminEmail,
            password: hashedPassword,
            role: UserRole.ADMIN,
            tenantId: tenant.id,
            isActive: true,
          },
        });

        // Initialize Employee record for Tenant Administrator
        const empCode = `EMP-${dto.slug.substring(0, 3).toUpperCase()}-001`;
        await tx.employee.create({
          data: {
            employeeCode: empCode,
            userId: adminUser.id,
            tenantId: tenant.id,
            department: 'Executive Administration',
            designation: 'Managing Director / Admin',
          },
        });
      }

      // Initialize default tenant configuration
      await tx.tenantConfig.upsert({
        where: { tenantId: tenant.id },
        create: {
          tenantId: tenant.id,
          config: {
            companyName: tenant.name,
            currency: 'INR',
            fiscalYearStart: '04-01',
          },
        },
        update: {},
      });

      return { tenant, adminUser };
    });

    await this.activityLogs.create({
      action: 'CREATE',
      module: 'TENANTS',
      description: `Tenant "${result.tenant.name}" created with admin user "${dto.adminEmail || 'None'}"`,
      userId,
      tenantId: result.tenant.id,
    });

    return {
      ...result.tenant,
      adminUser: result.adminUser
        ? {
            id: result.adminUser.id,
            email: result.adminUser.email,
            fullName: result.adminUser.fullName,
            role: result.adminUser.role,
          }
        : null,
    };
  }

  async findAll() {
    return this.prisma.tenant.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            users: true,
            employees: true,
            clients: true,
            projects: true,
            invoices: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            employees: true,
            clients: true,
            projects: true,
            invoices: true,
          },
        },
        users: {
          where: { role: UserRole.ADMIN },
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
          take: 5,
        },
      },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    return tenant;
  }

  async update(id: string, dto: UpdateTenantDto, userId: string) {
    await this.findOne(id);

    if (dto.slug) {
      const existing = await this.prisma.tenant.findFirst({
        where: {
          slug: dto.slug,
          NOT: { id },
        },
      });

      if (existing) {
        throw new ConflictException('Tenant slug already exists');
      }
    }

    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: dto,
    });

    await this.activityLogs.create({
      action: 'UPDATE',
      module: 'TENANTS',
      description: `Tenant "${tenant.name}" updated`,
      userId,
      tenantId: tenant.id,
    });

    return tenant;
  }

  async suspend(id: string, userId: string) {
    const tenant = await this.findOne(id);

    if (tenant.status === 'SUSPENDED') {
      return tenant;
    }

    const updated = await this.prisma.tenant.update({
      where: { id },
      data: { status: 'SUSPENDED' },
    });

    await this.activityLogs.create({
      action: 'UPDATE',
      module: 'TENANTS',
      description: `Tenant "${tenant.name}" suspended`,
      userId,
      tenantId: tenant.id,
    });

    return updated;
  }

  async activate(id: string, userId: string) {
    const tenant = await this.findOne(id);

    if (tenant.status === 'ACTIVE') {
      return tenant;
    }

    const updated = await this.prisma.tenant.update({
      where: { id },
      data: { status: 'ACTIVE' },
    });

    await this.activityLogs.create({
      action: 'UPDATE',
      module: 'TENANTS',
      description: `Tenant "${tenant.name}" activated`,
      userId,
      tenantId: tenant.id,
    });

    return updated;
  }

  async remove(id: string, userId: string) {
    const tenant = await this.findOne(id);

    await this.activityLogs.create({
      action: 'DELETE',
      module: 'TENANTS',
      description: `Tenant "${tenant.name}" deleted`,
      userId,
      tenantId: tenant.id,
    });

    await this.prisma.tenant.delete({
      where: { id },
    });

    return {
      message: 'Tenant deleted successfully',
      id,
    };
  }
}