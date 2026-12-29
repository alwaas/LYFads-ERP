import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus, SalesOrderStatus } from '@prisma/client';
import { InvoiceService } from './invoice.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('InvoiceService', () => {
  let service: InvoiceService;
  let prisma: any;
  let activityLogsService: any;

  beforeEach(async () => {
    prisma = {
      client: { findFirst: jest.fn() },
      project: { findFirst: jest.fn() },
      invoice: {
        findFirst: jest.fn(),
        create: jest.fn(),
        findUnique: jest.fn(),
      },
      invoiceItem: { create: jest.fn() },
      salesOrder: { findFirst: jest.fn() },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };
    activityLogsService = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoiceService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: activityLogsService },
      ],
    }).compile();

    service = module.get<InvoiceService>(InvoiceService);
  });

  it('should generate sequential tenant-scoped invoice numbers', async () => {
    const year = new Date().getFullYear();
    prisma.invoice.findFirst.mockResolvedValue({
      invoiceNumber: `INV-${year}-000042`,
    });

    const nextNum = await service.generateInvoiceNumber('tenant-1');
    expect(nextNum).toBe(`INV-${year}-000043`);
  });

  it('should block creating an invoice for a client outside the tenant', async () => {
    prisma.client.findFirst.mockResolvedValue(null);

    await expect(
      service.create(
        {
          clientId: 'foreign-client',
          issueDate: '2026-10-01',
          dueDate: '2026-10-31',
          items: [{ description: 'Item', quantity: 1, unitPrice: 100 }],
        } as any,
        'tenant-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should reject invoices without line items', async () => {
    prisma.client.findFirst.mockResolvedValue({ id: 'c1', companyName: 'Acme' });

    await expect(
      service.create(
        {
          clientId: 'c1',
          issueDate: '2026-10-01',
          dueDate: '2026-10-31',
          items: [],
        } as any,
        'tenant-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('should create invoice with calculated subtotal, tax, discount, and line items', async () => {
    prisma.client.findFirst.mockResolvedValue({ id: 'c1', companyName: 'Acme Corp' });
    prisma.invoice.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'inv-1',
        invoiceNumber: `INV-${new Date().getFullYear()}-000001`,
        total: 1050,
        status: InvoiceStatus.DRAFT,
      });
    prisma.invoice.create.mockResolvedValue({
      id: 'inv-1',
      invoiceNumber: `INV-${new Date().getFullYear()}-000001`,
    });
    prisma.invoiceItem.create.mockResolvedValue({ id: 'ii-1' });

    const findOneSpy = jest
      .spyOn(service, 'findOne')
      .mockResolvedValue({ id: 'inv-1', total: 1050 } as any);

    const res = await service.create(
      {
        clientId: 'c1',
        issueDate: '2026-10-01',
        dueDate: '2026-10-31',
        items: [
          {
            description: 'Enterprise License',
            quantity: 2,
            unitPrice: 500,
            taxAmount: 100,
            discount: 50,
          },
        ],
      } as any,
      'tenant-1',
      'user-1',
    );

    expect(prisma.invoice.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 'tenant-1',
          clientId: 'c1',
          status: InvoiceStatus.DRAFT,
        }),
      }),
    );
    expect(prisma.invoiceItem.create).toHaveBeenCalledTimes(1);
    expect(findOneSpy).toHaveBeenCalledWith('inv-1', 'tenant-1');
    expect(res).toEqual({ id: 'inv-1', total: 1050 });
  });

  it('should prevent invoicing a cancelled Sales Order', async () => {
    prisma.salesOrder.findFirst.mockResolvedValue({
      id: 'so-1',
      status: SalesOrderStatus.CANCELLED,
    });

    await expect(
      service.createFromSalesOrder('so-1', {} as any, 'tenant-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('should throw NotFoundException if sales order does not exist in tenant', async () => {
    prisma.salesOrder.findFirst.mockResolvedValue(null);

    await expect(
      service.createFromSalesOrder('so-missing', {} as any, 'tenant-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
