import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AssetStatus, DepreciationMethod } from '@prisma/client';
import { FixedAssetsService } from './fixed-assets.service';
import { PrismaService } from '../../database/prisma.service';
import { GlService } from '../gl/gl.service';

describe('FixedAssetsService', () => {
  let service: FixedAssetsService;
  let prisma: any;
  let glService: any;

  beforeEach(async () => {
    prisma = {
      fixedAsset: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      depreciationSchedule: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(async (ops) => Promise.all(ops)),
    };
    glService = {
      createJournalEntry: jest.fn().mockResolvedValue({ id: 'gl-dep-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FixedAssetsService,
        { provide: PrismaService, useValue: prisma },
        { provide: GlService, useValue: glService },
      ],
    }).compile();

    service = module.get<FixedAssetsService>(FixedAssetsService);
  });

  it('should create fixed asset when salvageValue < cost and assetCode is unique', async () => {
    prisma.fixedAsset.findUnique.mockResolvedValue(null);
    prisma.fixedAsset.create.mockResolvedValue({
      id: 'ast-1',
      assetCode: 'AST-LAP-01',
      cost: 2400,
      bookValue: 2400,
    });

    const asset = await service.createAsset(
      {
        assetCode: 'AST-LAP-01',
        name: 'CNC Machine',
        acquisitionDate: '2026-01-01',
        cost: 2400,
        salvageValue: 0,
        usefulLifeMonths: 24,
        depreciationMethod: DepreciationMethod.SLM,
      } as any,
      'tenant-1',
    );

    expect(asset.assetCode).toBe('AST-LAP-01');
  });

  it('should reject duplicate assetCode per tenant and invalid salvageValue >= cost', async () => {
    prisma.fixedAsset.findUnique.mockResolvedValue({ id: 'existing' });
    await expect(
      service.createAsset({ assetCode: 'AST-1', cost: 1000 } as any, 'tenant-1'),
    ).rejects.toThrow(ConflictException);

    prisma.fixedAsset.findUnique.mockResolvedValue(null);
    await expect(
      service.createAsset({ assetCode: 'AST-2', cost: 1000, salvageValue: 1000 } as any, 'tenant-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('should run idempotent monthly SLM depreciation and post balanced GL journal', async () => {
    prisma.fixedAsset.findMany.mockResolvedValue([
      {
        id: 'ast-1',
        assetCode: 'AST-001',
        name: 'Delivery Van',
        cost: 12000,
        salvageValue: 2000,
        usefulLifeMonths: 10,
        bookValue: 12000,
        accumulatedDepreciation: 0,
        depreciationMethod: DepreciationMethod.SLM,
        status: AssetStatus.ACTIVE,
      },
    ]);
    prisma.depreciationSchedule.findUnique.mockResolvedValue(null);
    prisma.depreciationSchedule.create.mockResolvedValue({ id: 'sch-1' });
    prisma.fixedAsset.update.mockResolvedValue({ id: 'ast-1', bookValue: 11000 });

    const res = await service.runDepreciationForMonth('tenant-1', '2026-10', 'u-1');

    // (12000 - 2000) / 10 = 1000 monthly depreciation
    expect(glService.createJournalEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        reference: 'DEP-AST-001-2026-10',
        lines: [
          expect.objectContaining({ accountCode: '6010', debit: 1000, credit: 0 }),
          expect.objectContaining({ accountCode: '1590', debit: 0, credit: 1000 }),
        ],
      }),
      'tenant-1',
      'u-1',
    );
    expect(res.results[0]).toMatchObject({
      assetId: 'ast-1',
      skipped: false,
      depreciationAmount: 1000,
      newBookValue: 11000,
    });
  });

  it('should skip depreciation if month schedule already exists (idempotency)', async () => {
    prisma.fixedAsset.findMany.mockResolvedValue([
      { id: 'ast-1', assetCode: 'AST-001', cost: 1200, salvageValue: 0, usefulLifeMonths: 12, bookValue: 1200, accumulatedDepreciation: 0 },
    ]);
    prisma.depreciationSchedule.findUnique.mockResolvedValue({ id: 'already-done' });

    const res = await service.runDepreciationForMonth('tenant-1', '2026-10');
    expect(res.results[0].skipped).toBe(true);
    expect(glService.createJournalEntry).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException when findOne misses asset in tenant', async () => {
    prisma.fixedAsset.findFirst.mockResolvedValue(null);
    await expect(service.findOne('missing', 'tenant-1')).rejects.toThrow(NotFoundException);
  });
});
