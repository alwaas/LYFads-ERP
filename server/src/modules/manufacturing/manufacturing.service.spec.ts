import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { StockMovementType } from '@prisma/client';
import { ManufacturingService } from './manufacturing.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('ManufacturingService', () => {
  let service: ManufacturingService;
  let prisma: any;
  let activityLogs: any;
  let configStore: any;

  beforeEach(async () => {
    configStore = null;
    prisma = {
      tenantConfig: {
        findUnique: jest.fn(async () => (configStore ? { config: configStore } : null)),
        upsert: jest.fn(async ({ create }: any) => {
          configStore = create.config;
          return { config: configStore };
        }),
      },
      product: {
        findFirst: jest.fn(),
      },
      inventory: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      stockMovement: {
        create: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };
    activityLogs = { create: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ManufacturingService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: activityLogs },
      ],
    }).compile();

    service = module.get<ManufacturingService>(ManufacturingService);
  });

  it('should create a BOM and calculate totalComponentCost & totalUnitCost accurately', async () => {
    prisma.product.findFirst
      .mockResolvedValueOnce({ id: 'fg-1', name: 'Smart Drone', sku: 'DRN-01' })
      .mockResolvedValueOnce({ id: 'raw-1', name: 'Carbon Frame', sku: 'CF-01', purchasePrice: 50 })
      .mockResolvedValueOnce({ id: 'raw-2', name: 'Brushless Motor', sku: 'BM-04', purchasePrice: 25 });

    const bom = await service.createBom(
      'tenant-1',
      {
        name: 'Drone Assembly V1',
        finishedProductId: 'fg-1',
        outputQuantity: 2,
        routingLaborCost: 40,
        overheadCost: 20,
        items: [
          { productId: 'raw-1', quantity: 2 }, // 100
          { productId: 'raw-2', quantity: 8 }, // 200
        ],
      },
      'user-1',
    );

    // Component cost = 300; + 40 + 20 = 360 / 2 output = 180 unit cost
    expect(bom.bomCode).toBe('BOM-001');
    expect(bom.totalComponentCost).toBe(300);
    expect(bom.totalUnitCost).toBe(180);
  });

  it('should throw NotFoundException if BOM is missing when creating Work Order', async () => {
    await expect(
      service.createWorkOrder(
        'tenant-1',
        { bomId: 'NON_EXISTENT', plannedQuantity: 5, startDate: '', dueDate: '' },
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('should enforce PLANNED -> IN_PROGRESS transition on startWorkOrder', async () => {
    configStore = {
      manufacturing: {
        boms: [],
        workOrders: [{ id: 'wo-1', orderNumber: 'WO-0001', status: 'COMPLETED' }],
      },
    };

    await expect(service.startWorkOrder('tenant-1', 'wo-1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('should record quality check and complete work order with component deduction + finished goods stock-in', async () => {
    configStore = {
      manufacturing: {
        boms: [
          {
            id: 'bom-1',
            name: 'Standard Frame',
            finishedProductId: 'fg-1',
            finishedProductName: 'Bicycle',
            finishedProductSku: 'BK-1',
            outputQuantity: 1,
            totalUnitCost: 100,
            items: [{ productId: 'raw-1', quantity: 2 }],
          },
        ],
        workOrders: [],
      },
    };

    const wo = await service.createWorkOrder(
      'tenant-1',
      {
        bomId: 'bom-1',
        plannedQuantity: 10,
        startDate: '2026-10-01',
        dueDate: '2026-10-05',
        priority: 'HIGH',
      },
      'user-1',
    );
    expect(wo.totalCost).toBe(1000);

    await service.startWorkOrder('tenant-1', wo.id, 'user-1');
    const qcOrder = await service.updateQualityCheck(
      'tenant-1',
      wo.id,
      { status: 'PASSED', defectCount: 0, toleranceScore: 99, notes: 'Clean weld' },
      'qc-1',
    );
    expect(qcOrder.status).toBe('QUALITY_CHECK');

    prisma.inventory.findFirst
      .mockResolvedValueOnce({ id: 'inv-raw', quantity: 50 }) // raw-1
      .mockResolvedValueOnce({ id: 'inv-fg', quantity: 5 }); // fg-1

    const completed = await service.completeWorkOrder('tenant-1', wo.id, 10, 0, 'user-1');

    expect(completed.status).toBe('COMPLETED');
    expect(prisma.inventory.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'inv-raw' },
      data: { quantity: expect.anything() }, // 50 - 2*10 = 30
    });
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

    const stats = await service.getStats('tenant-1');
    expect(stats.completedCount).toBe(1);
    expect(stats.qualityPassRate).toBe(100);
  });
});
