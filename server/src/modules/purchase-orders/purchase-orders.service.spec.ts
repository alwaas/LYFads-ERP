import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PurchaseOrdersService } from './purchase-orders.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { InventoryService } from '../inventory/inventory.service';

describe('PurchaseOrdersService (Procurement & RFQs)', () => {
  let service: PurchaseOrdersService;
  let prisma: any;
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
      vendor: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      purchaseOrder: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PurchaseOrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { create: jest.fn(), log: jest.fn() } },
        { provide: InventoryService, useValue: {} },
      ],
    }).compile();

    service = module.get<PurchaseOrdersService>(PurchaseOrdersService);
  });

  it('should prevent creating a Purchase Order for a vendor outside the tenant', async () => {
    prisma.vendor.findFirst.mockResolvedValue(null);

    await expect(
      service.create(
        {
          vendorId: 'foreign-vendor',
          title: 'Raw Material PO',
          orderDate: '2026-10-01',
          items: [{ description: 'Steel', quantity: 5, unitPrice: 100 }],
        } as any,
        'tenant-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should broadcast RFQ, log multiple vendor bids, award winning bid & auto-generate PO', async () => {
    const rfq = await service.createRfq(
      'tenant-1',
      {
        title: 'Server Rack Procurement',
        deadlineDate: '2026-11-01',
        items: [{ name: '42U Rack', quantity: 4, targetPrice: 800 }],
      },
      'u-1',
    );
    expect(rfq.status).toBe('OPEN');

    await service.addVendorBid('tenant-1', rfq.id, {
      vendorId: 'v-1',
      vendorName: 'RackPro',
      unitPrice: 750,
      totalPrice: 3000,
      deliveryDays: 7,
      paymentTerms: 'NET_30',
      warrantyPeriod: '2 Years',
    });
    await service.addVendorBid('tenant-1', rfq.id, {
      vendorId: 'v-2',
      vendorName: 'MegaHardware',
      unitPrice: 900,
      totalPrice: 3600,
      deliveryDays: 5,
      paymentTerms: 'NET_15',
      warrantyPeriod: '1 Year',
    });

    const createPoSpy = jest.spyOn(service, 'create').mockResolvedValue({
      id: 'po-1',
      poNumber: 'PO-2026-000001',
      totalAmount: 3000,
    } as any);

    const awardResult = await service.awardRfq('tenant-1', rfq.id, 'v-1', 'u-1');

    expect(createPoSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        vendorId: 'v-1',
        title: 'Awarded RFQ: Server Rack Procurement',
      }),
      'tenant-1',
      'u-1',
    );
    expect(awardResult.rfq.status).toBe('AWARDED');
    expect(awardResult.rfq.bids.find((b: any) => b.vendorId === 'v-1').status).toBe('ACCEPTED');
    expect(awardResult.rfq.bids.find((b: any) => b.vendorId === 'v-2').status).toBe('REJECTED');
  });

  it('should throw NotFoundException when awarding missing RFQ or missing vendor bid', async () => {
    await expect(service.awardRfq('tenant-1', 'missing-rfq', 'v-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should compute procurement spend breakdown and fulfillment rate', async () => {
    configStore = {
      procurement: {
        rfqs: [{ id: 'r1', status: 'OPEN' }, { id: 'r2', status: 'AWARDED' }],
      },
    };
    prisma.purchaseOrder.findMany.mockResolvedValue([
      { vendorId: 'v1', totalAmount: 2500, status: 'RECEIVED', vendor: { name: 'Alpha Supply' } },
      { vendorId: 'v1', totalAmount: 1500, status: 'DRAFT', vendor: { name: 'Alpha Supply' } },
    ]);
    prisma.vendor.findMany.mockResolvedValue([{ id: 'v1', name: 'Alpha Supply' }]);

    const analytics = await service.getProcurementAnalytics('tenant-1');

    expect(analytics.totalSpend).toBe(4000);
    expect(analytics.totalOrders).toBe(2);
    expect(analytics.activeRfqs).toBe(1);
    expect(analytics.fulfillmentRate).toBe(50);
    expect(analytics.vendorSpendBreakdown[0]).toEqual({
      name: 'Alpha Supply',
      spend: 4000,
      count: 2,
      rating: 5,
    });
  });
});
