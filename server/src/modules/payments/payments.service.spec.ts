import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      invoice: { findUnique: jest.fn(), update: jest.fn() },
      client: { findUnique: jest.fn() },
      payment: { create: jest.fn(), findUnique: jest.fn() },
      paymentAllocation: { create: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
  });

  it('should block payment for invoice belonging to another tenant', async () => {
    prisma.invoice.findUnique.mockResolvedValue({
      id: 'inv-x',
      tenantId: 'other-t',
      clientId: 'c-1',
    });

    await expect(
      service.create({ invoiceId: 'inv-x', amount: 100, paymentDate: '2026-10-01' } as any, 'tenant-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should throw NotFoundException when invoice or client does not exist', async () => {
    prisma.invoice.findUnique.mockResolvedValue(null);

    await expect(
      service.create({ invoiceId: 'missing', amount: 100, paymentDate: '2026-10-01' } as any, 'tenant-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should reject non-positive payment amounts', async () => {
    prisma.client.findUnique.mockResolvedValue({ id: 'c-1', tenantId: 'tenant-1' });

    await expect(
      service.create({ clientId: 'c-1', amount: 0, paymentDate: '2026-10-01' } as any, 'tenant-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('should create payment and allocation transactionally when invoiceId is provided', async () => {
    prisma.invoice.findUnique
      .mockResolvedValueOnce({ id: 'inv-1', tenantId: 'tenant-1', clientId: 'c-1' })
      .mockResolvedValue({ id: 'inv-1', total: 500, paidAmount: 0, dueDate: new Date('2026-12-31') });
    prisma.client.findUnique.mockResolvedValue({ id: 'c-1', tenantId: 'tenant-1' });
    prisma.payment.create.mockResolvedValue({ id: 'pay-1', amount: 250 });
    prisma.payment.findUnique.mockResolvedValue({
      id: 'pay-1',
      amount: 250,
      tenantId: 'tenant-1',
      allocations: [{ amount: 250 }],
    });
    prisma.paymentAllocation.create.mockResolvedValue({ id: 'alloc-1' });
    jest.spyOn<any, any>(service, 'refreshInvoice').mockResolvedValue(undefined);

    const payment = await service.create(
      { invoiceId: 'inv-1', amount: 250, paymentDate: '2026-10-01' } as any,
      'tenant-1',
      'user-1',
    );

    expect(payment.id).toBe('pay-1');
    expect(prisma.paymentAllocation.create).toHaveBeenCalled();
  });
});
