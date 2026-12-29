import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { JournalEntryStatus } from '@prisma/client';
import { GlService } from './gl.service';
import { PrismaService } from '../../database/prisma.service';

describe('GlService (General Ledger)', () => {
  let service: GlService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      journalEntry: {
        count: jest.fn(),
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GlService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<GlService>(GlService);
  });

  it('should create a balanced double-entry journal entry with sequential entryNumber', async () => {
    prisma.journalEntry.count.mockResolvedValue(4);
    prisma.journalEntry.create.mockResolvedValue({
      id: 'je-1',
      entryNumber: `JE-${new Date().getFullYear()}-00005`,
      status: JournalEntryStatus.POSTED,
      lines: [
        { accountCode: '1000', accountName: 'Cash', debit: 5000, credit: 0 },
        { accountCode: '4000', accountName: 'Revenue', debit: 0, credit: 5000 },
      ],
    });

    const entry = await service.createJournalEntry(
      {
        description: 'Client payment received',
        reference: 'PAY-001',
        lines: [
          { accountCode: '1000', accountName: 'Cash', debit: 5000, credit: 0 },
          { accountCode: '4000', accountName: 'Revenue', debit: 0, credit: 5000 },
        ],
      } as any,
      'tenant-1',
      'user-1',
    );

    expect(entry.entryNumber).toBe(`JE-${new Date().getFullYear()}-00005`);
    expect(entry.status).toBe(JournalEntryStatus.POSTED);
  });

  it('should reject empty journal lines with BadRequestException', async () => {
    await expect(
      service.createJournalEntry({ description: 'Empty', lines: [] } as any, 'tenant-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject unbalanced debits and credits with BadRequestException', async () => {
    await expect(
      service.createJournalEntry(
        {
          description: 'Unbalanced',
          lines: [
            { accountCode: '1000', accountName: 'Cash', debit: 1000, credit: 0 },
            { accountCode: '4000', accountName: 'Revenue', debit: 0, credit: 900 },
          ],
        } as any,
        'tenant-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('should throw NotFoundException when journal entry is missing or belongs to another tenant', async () => {
    prisma.journalEntry.findFirst.mockResolvedValue(null);

    await expect(service.findOne('je-other', 'tenant-1')).rejects.toThrow(NotFoundException);
    expect(prisma.journalEntry.findFirst).toHaveBeenCalledWith({
      where: { id: 'je-other', tenantId: 'tenant-1' },
      include: { lines: true },
    });
  });
});
