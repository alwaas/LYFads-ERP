import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SalesOrderStatus } from '@prisma/client';
import { SalesOrdersService } from './sales-orders.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { InventoryService } from '../inventory/inventory.service';

describe('SalesOrdersService (Digital Commerce & Sales Orders)', () => {
  let service: SalesOrdersService;
  let prisma: any;
  let activityLogs: any;

  beforeEach(async () => {
    prisma = {
      product: { findMany: jest.fn() },
      client: { findFirst: jest.fn(), create: jest.fn() },
      salesOrder: { findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn() },
    };
    activityLogs = { create: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SalesOrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: activityLogs },
        { provide: InventoryService, useValue: {} },
      ],
    }).compile();

    service = module.get<SalesOrdersService>(SalesOrdersService);
  });

  it('should map commerce catalog with stock and low-stock indicators', async () => {
    prisma.product.findMany.mockResolvedValue([
      {
        id: 'p1',
        name: 'Enterprise Router',
        sku: 'RTR-100',
        category: 'Networking',
        sellingPrice: 299,
        taxRate: 10,
        reorderLevel: 10,
        inventory: { quantity: 5 },
      },
      {
        id: 'p2',
        name: 'Fiber Cable',
        sku: 'FBR-200',
        category: 'Cables',
        sellingPrice: 45,
        taxRate: 5,
        reorderLevel: 10,
        inventory: { quantity: 0 },
      },
    ]);

    const catalog = await service.getCommerceCatalog('tenant-1');

    expect(catalog).toHaveLength(2);
    expect(catalog[0]).toMatchObject({
      name: 'Enterprise Router',
      quantityOnHand: 5,
      inStock: true,
      isLowStock: true,
    });
    expect(catalog[1]).toMatchObject({
      name: 'Fiber Cable',
      quantityOnHand: 0,
      inStock: false,
      isLowStock: false,
    });
  });

  it('should reject commerce orders with empty cart items', async () => {
    await expect(
      service.createCommerceOrder(
        {
          customerName: 'Acme',
          customerEmail: 'buy@acme.test',
          shippingAddress: '123 Main St',
          items: [],
        },
        'tenant-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('should auto-provision missing client and create SUBMITTED commerce order', async () => {
    prisma.client.findFirst.mockResolvedValue(null);
    prisma.client.create.mockResolvedValue({ id: 'c-new', companyName: 'New Buyer' });
    prisma.product.findMany.mockResolvedValue([
      { id: 'p1', name: 'Widget Pro', unit: 'Unit', sellingPrice: 100, taxRate: 10 },
    ]);
    prisma.salesOrder.findFirst.mockResolvedValue(null);
    prisma.salesOrder.create.mockResolvedValue({
      id: 'so-1',
      orderNumber: `SO-${new Date().getFullYear()}-000001`,
      status: SalesOrderStatus.SUBMITTED,
    });

    const created = await service.createCommerceOrder(
      {
        customerName: 'New Buyer',
        customerEmail: 'buyer@new.test',
        shippingAddress: '742 Evergreen Terrace',
        paymentMethod: 'NET_30',
        items: [{ productId: 'p1', quantity: 3 }],
      },
      'tenant-1',
      'u-1',
    );

    expect(prisma.client.create).toHaveBeenCalled();
    expect(created.status).toBe(SalesOrderStatus.SUBMITTED);
    expect(prisma.salesOrder.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 'tenant-1',
          clientId: 'c-new',
        }),
      }),
    );
  });

  it('should compute Commerce Analytics (GMV, AOV, fulfillmentRate, topSellingProducts)', async () => {
    prisma.salesOrder.findMany.mockResolvedValue([
      {
        totalAmount: 1000,
        status: SalesOrderStatus.FULFILLED,
        items: [
          {
            productId: 'p1',
            description: 'Server',
            quantity: 2,
            lineTotal: 1000,
            product: { name: 'Server', sku: 'SRV-1' },
          },
        ],
      },
      {
        totalAmount: 500,
        status: SalesOrderStatus.SUBMITTED,
        items: [
          {
            productId: 'p2',
            description: 'Switch',
            quantity: 5,
            lineTotal: 500,
            product: { name: 'Switch', sku: 'SW-1' },
          },
        ],
      },
    ]);

    const analytics = await service.getCommerceAnalytics('tenant-1');

    expect(analytics.totalGmv).toBe(1500);
    expect(analytics.totalOrders).toBe(2);
    expect(analytics.completedOrders).toBe(1);
    expect(analytics.pendingFulfillment).toBe(1);
    expect(analytics.averageOrderValue).toBe(750);
    expect(analytics.fulfillmentRate).toBe(50);
    expect(analytics.topSellingProducts[0].name).toBe('Server');
  });
});
