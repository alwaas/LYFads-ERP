import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserRole } from '@prisma/client';
import { TenantsService } from './tenants.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed-secret'),
  compare: jest.fn(),
}));

describe('TenantsService', () => {
  let service: TenantsService;
  let prisma: any;
  let activityLogs: any;

  beforeEach(async () => {
    prisma = {
      tenant: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      employee: {
        create: jest.fn(),
      },
      tenantConfig: {
        upsert: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    activityLogs = {
      create: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: activityLogs },
      ],
    }).compile();

    service = module.get<TenantsService>(TenantsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create (Multi-Tenant Auto-Provisioning)', () => {
    it('should provision a tenant, admin user, employee profile, and default config atomically', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);
      prisma.user.findUnique.mockResolvedValue(null);

      const createdTenant = {
        id: 'tenant-1',
        name: 'Acme Startup',
        slug: 'acme-startup',
        status: 'ACTIVE',
        maxUsers: 25,
        maxStorage: 4096,
      };
      const createdAdmin = {
        id: 'user-1',
        email: 'admin@acme.test',
        fullName: 'Acme Admin',
        role: UserRole.ADMIN,
        tenantId: 'tenant-1',
      };

      prisma.tenant.create.mockResolvedValue(createdTenant);
      prisma.user.create.mockResolvedValue(createdAdmin);
      prisma.employee.create.mockResolvedValue({ id: 'emp-1' });
      prisma.tenantConfig.upsert.mockResolvedValue({ id: 'cfg-1' });

      const result = await service.create(
        {
          name: 'Acme Startup',
          slug: 'acme-startup',
          maxUsers: 25,
          maxStorage: 4096,
          adminEmail: 'admin@acme.test',
          adminPassword: 'Password123!',
          adminFullName: 'Acme Admin',
        },
        'super-admin-1',
      );

      expect(bcrypt.hash).toHaveBeenCalledWith('Password123!', 10);
      expect(prisma.tenant.create).toHaveBeenCalled();
      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'admin@acme.test',
            role: UserRole.ADMIN,
            tenantId: 'tenant-1',
          }),
        }),
      );
      expect(prisma.employee.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            employeeCode: 'EMP-ACM-001',
            tenantId: 'tenant-1',
          }),
        }),
      );
      expect(prisma.tenantConfig.upsert).toHaveBeenCalled();
      expect(activityLogs.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CREATE', module: 'TENANTS' }),
      );
      expect(result.adminUser).toEqual({
        id: 'user-1',
        email: 'admin@acme.test',
        fullName: 'Acme Admin',
        role: UserRole.ADMIN,
      });
    });

    it('should throw ConflictException when tenant slug already exists', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ id: 'existing-tenant' });

      await expect(
        service.create({ name: 'Dup', slug: 'dup-slug' } as any, 'super-1'),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException when adminEmail already exists', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);
      prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' });

      await expect(
        service.create(
          {
            name: 'New Co',
            slug: 'new-co',
            adminEmail: 'taken@test.com',
            adminPassword: 'secret',
          } as any,
          'super-1',
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findOne & lifecycle transitions', () => {
    it('should throw NotFoundException if tenant does not exist', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing-id')).rejects.toThrow(NotFoundException);
    });

    it('should suspend an active tenant and log activity', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', name: 'Beta', status: 'ACTIVE' });
      prisma.tenant.update.mockResolvedValue({ id: 't1', name: 'Beta', status: 'SUSPENDED' });

      const result = await service.suspend('t1', 'super-1');

      expect(result.status).toBe('SUSPENDED');
      expect(prisma.tenant.update).toHaveBeenCalledWith({
        where: { id: 't1' },
        data: { status: 'SUSPENDED' },
      });
    });

    it('should return immediately without DB update if tenant is already SUSPENDED', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', name: 'Beta', status: 'SUSPENDED' });

      const result = await service.suspend('t1', 'super-1');

      expect(result.status).toBe('SUSPENDED');
      expect(prisma.tenant.update).not.toHaveBeenCalled();
    });

    it('should activate a suspended tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', name: 'Beta', status: 'SUSPENDED' });
      prisma.tenant.update.mockResolvedValue({ id: 't1', name: 'Beta', status: 'ACTIVE' });

      const result = await service.activate('t1', 'super-1');
      expect(result.status).toBe('ACTIVE');
    });

    it('should reject update when target slug collides with another tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', name: 'Beta', slug: 'beta' });
      prisma.tenant.findFirst.mockResolvedValue({ id: 't2', slug: 'taken' });

      await expect(
        service.update('t1', { slug: 'taken' } as any, 'super-1'),
      ).rejects.toThrow(ConflictException);
    });

    it('should delete tenant and return confirmation message', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', name: 'Beta' });
      prisma.tenant.delete.mockResolvedValue({ id: 't1' });

      const res = await service.remove('t1', 'super-1');
      expect(res).toEqual({ message: 'Tenant deleted successfully', id: 't1' });
      expect(prisma.tenant.delete).toHaveBeenCalledWith({ where: { id: 't1' } });
    });
  });
});
