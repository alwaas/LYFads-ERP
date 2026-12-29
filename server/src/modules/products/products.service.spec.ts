import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ProductsService } from './products.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      product: { findFirst: jest.fn(), create: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { create: jest.fn() } },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  it('should create product with unique SKU inside tenant', async () => {
    prisma.product.findFirst.mockResolvedValue(null);
    prisma.product.create.mockResolvedValue({ id: 'p-1', sku: 'SKU-100', name: 'Sensor' });

    const prod = await service.create(
      { sku: 'SKU-100', name: 'Sensor', sellingPrice: 50 } as any,
      'tenant-1',
      'u-1',
    );
    expect(prod.sku).toBe('SKU-100');
  });

  it('should throw ConflictException on duplicate SKU within tenant', async () => {
    prisma.product.findFirst.mockResolvedValue({ id: 'p-dup' });

    await expect(
      service.create({ sku: 'SKU-100', name: 'Sensor' } as any, 'tenant-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('should throw ForbiddenException on tenantId mismatch', async () => {
    await expect(
      service.create({ sku: 'SKU-101', name: 'X', tenantId: 'other-t' } as any, 'tenant-1'),
    ).rejects.toThrow(ForbiddenException);
  });
});
