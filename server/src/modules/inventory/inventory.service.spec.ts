import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { StockMovementType } from '@prisma/client';
import { InventoryService } from './inventory.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('InventoryService', () => {
  let service: InventoryService;
  let prisma: any;
  let activityLogs: any;

  beforeEach(async () => {
    prisma = {
      inventory: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
      product: {
        findFirst: jest.fn(),
      },
      stockMovement: {
        create: jest.fn(),
      },
    };
    activityLogs = { create: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: activityLogs },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
  });

  describe('getAnalyticsAndForecast', () => {
    it('should compute stock valuation, reorder urgency, and warehouse summaries', async () => {
      prisma.inventory.findMany.mockResolvedValue([
        {
          id: 'inv-1',
          productId: 'p-1',
          quantity: 5,
          product: {
            name: 'Steel Bolt',
            sku: 'SB-01',
            unit: 'Box',
            purchasePrice: 10,
            reorderLevel: 20, // dailyUsageRate = max(0.5, 1) = 1 => 5 daysRemaining => CRITICAL
          },
        },
        {
          id: 'inv-2',
          productId: 'p-2',
          quantity: 0,
          product: {
            name: 'Copper Coil',
            sku: 'CC-02',
            unit: 'Roll',
            purchasePrice: 50,
            reorderLevel: 10,
          },
        },
        {
          id: 'inv-3',
          productId: 'p-3',
          quantity: 100,
          product: {
            name: 'Circuit Board',
            sku: 'CB-03',
            unit: 'Units',
            purchasePrice: 25,
            reorderLevel: 20, // dailyUsageRate = 1 => 100 days => HEALTHY
          },
        },
      ]);

      const result = await service.getAnalyticsAndForecast('tenant-1');

      expect(result.totalItems).toBe(3);
      expect(result.totalValuation).toBe(5 * 10 + 0 * 50 + 100 * 25); // 2550
      expect(result.lowStockCount).toBe(1);
      expect(result.outOfStockCount).toBe(1);
      expect(result.items[0].reorderUrgency).toBe('CRITICAL');
      expect(result.items[2].reorderUrgency).toBe('HEALTHY');
      expect(result.warehouses).toHaveLength(3);
    });
  });

  describe('transferStock', () => {
    it('should reject non-positive transfer quantities', async () => {
      await expect(
        service.transferStock('p-1', 0, 'WH-A', 'WH-B', 'BATCH-1', 'tenant-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if product does not belong to tenant', async () => {
      prisma.product.findFirst.mockResolvedValue(null);

      await expect(
        service.transferStock('p-missing', 10, 'WH-A', 'WH-B', 'B1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should reject transfer when stock quantity is insufficient', async () => {
      prisma.product.findFirst.mockResolvedValue({ id: 'p-1', name: 'Bolt' });
      prisma.inventory.findFirst.mockResolvedValue({ id: 'inv-1', quantity: 5 });

      await expect(
        service.transferStock('p-1', 12, 'WH-A', 'WH-B', 'B1', 'tenant-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should record outbound and inbound StockMovement logs for valid transfer', async () => {
      prisma.product.findFirst.mockResolvedValue({ id: 'p-1', name: 'Bolt' });
      prisma.inventory.findFirst.mockResolvedValue({ id: 'inv-1', quantity: 50 });
      prisma.stockMovement.create.mockResolvedValue({ id: 'mov-1' });

      await service.transferStock('p-1', 15, 'WH-CENTRAL', 'WH-REGIONAL', 'B-99', 'tenant-1', 'u-1');

      expect(prisma.stockMovement.create).toHaveBeenCalledTimes(2);
      expect(prisma.stockMovement.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          data: expect.objectContaining({ type: StockMovementType.ADJUSTMENT_OUT }),
        }),
      );
      expect(prisma.stockMovement.create).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          data: expect.objectContaining({ type: StockMovementType.ADJUSTMENT_IN }),
        }),
      );
    });
  });
});
