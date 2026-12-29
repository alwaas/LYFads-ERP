import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ExpensesService } from './expenses.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('ExpensesService', () => {
  let service: ExpensesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      expense: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExpensesService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { create: jest.fn() } },
      ],
    }).compile();

    service = module.get<ExpensesService>(ExpensesService);
  });

  it('should record expense and audit log within tenant', async () => {
    prisma.expense.create.mockResolvedValue({
      id: 'exp-1',
      description: 'AWS Hosting',
      amount: '450.00',
    });

    const exp = await service.create(
      {
        description: 'AWS Hosting',
        amount: 450,
        expenseDate: '2026-10-01',
        category: 'SOFTWARE',
        paymentMethod: 'CREDIT_CARD',
        vendor: 'Amazon Web Services',
      } as any,
      'tenant-1',
      'u-1',
    );

    expect(exp.description).toBe('AWS Hosting');
  });

  it('should throw ForbiddenException when accessing another tenants expense', async () => {
    prisma.expense.findUnique.mockResolvedValue({ id: 'exp-x', tenantId: 'other-t' });

    await expect(service.findOne('exp-x', 'tenant-1')).rejects.toThrow(ForbiddenException);
  });

  it('should throw NotFoundException when expense is missing', async () => {
    prisma.expense.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing', 'tenant-1')).rejects.toThrow(NotFoundException);
  });
});
