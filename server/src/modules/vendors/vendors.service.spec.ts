import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { VendorsService } from './vendors.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('VendorsService', () => {
  let service: VendorsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      vendor: { findFirst: jest.fn(), create: jest.fn(), findMany: jest.fn(), count: jest.fn() },
      $transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VendorsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { create: jest.fn() } },
      ],
    }).compile();

    service = module.get<VendorsService>(VendorsService);
  });

  it('should create vendor scoped to tenantId', async () => {
    prisma.vendor.findFirst.mockResolvedValue(null);
    prisma.vendor.create.mockResolvedValue({
      id: 'v-1',
      name: 'Global Metals',
      vendorCode: 'VEND-001',
      tenantId: 'tenant-1',
    });

    const vendor = await service.create(
      { name: 'Global Metals', vendorCode: 'VEND-001' } as any,
      'tenant-1',
      'user-1',
    );

    expect(vendor.vendorCode).toBe('VEND-001');
  });

  it('should reject cross-tenant vendor creation with ForbiddenException', async () => {
    await expect(
      service.create({ name: 'Cross', tenantId: 'other' } as any, 'tenant-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should reject duplicate vendorCode inside the same tenant', async () => {
    prisma.vendor.findFirst.mockResolvedValue({ id: 'v-existing' });

    await expect(
      service.create({ name: 'Dup', vendorCode: 'VEND-001' } as any, 'tenant-1'),
    ).rejects.toThrow(ConflictException);
  });
});
