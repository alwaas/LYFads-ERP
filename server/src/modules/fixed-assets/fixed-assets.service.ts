import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { GlService } from '../gl/gl.service';
import { CreateFixedAssetDto } from './dto/create-fixed-asset.dto';
import { DisposeFixedAssetDto } from './dto/dispose-fixed-asset.dto';
import { AssetStatus, DepreciationMethod } from '@prisma/client';

@Injectable()
export class FixedAssetsService {
  private readonly logger = new Logger(FixedAssetsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly glService: GlService,
  ) {}

  async createAsset(dto: CreateFixedAssetDto, tenantId: string) {
    const assetCode =
      dto.assetCode ||
      `AST-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const existing = await this.prisma.fixedAsset.findUnique({
      where: {
        assetCode_tenantId: {
          assetCode,
          tenantId,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Asset with code ${assetCode} already exists for this tenant`,
      );
    }

    const salvageValue = dto.salvageValue ?? 0;
    if (salvageValue >= dto.cost) {
      throw new BadRequestException('Salvage value must be less than asset cost');
    }

    return this.prisma.fixedAsset.create({
      data: {
        tenantId,
        assetCode,
        name: dto.name,
        description: dto.description,
        category: dto.category || 'GENERAL',
        acquisitionDate: new Date(dto.acquisitionDate),
        cost: dto.cost,
        depreciationMethod: dto.depreciationMethod || DepreciationMethod.SLM,
        usefulLifeMonths: dto.usefulLifeMonths,
        salvageValue,
        accumulatedDepreciation: 0,
        bookValue: dto.cost,
        status: AssetStatus.ACTIVE,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.fixedAsset.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      include: {
        disposals: true,
      },
    });
  }

  async findOne(id: string, tenantId: string) {
    const asset = await this.prisma.fixedAsset.findFirst({
      where: { id, tenantId },
      include: {
        schedules: { orderBy: { month: 'asc' } },
        disposals: true,
      },
    });

    if (!asset) {
      throw new NotFoundException(`Fixed asset with ID ${id} not found`);
    }

    return asset;
  }

  async runDepreciationForMonth(tenantId: string, monthStr?: string, userId?: string) {
    const month = monthStr || new Date().toISOString().substring(0, 7); // Format: YYYY-MM
    this.logger.log(`Running depreciation for tenant ${tenantId}, month: ${month}`);

    const activeAssets = await this.prisma.fixedAsset.findMany({
      where: { tenantId, status: AssetStatus.ACTIVE },
    });

    const results: any[] = [];

    for (const asset of activeAssets) {
      // 1. Check if schedule already exists for (assetId, month) -> Idempotent!
      const existingSchedule = await this.prisma.depreciationSchedule.findUnique({
        where: {
          assetId_month: {
            assetId: asset.id,
            month,
          },
        },
      });

      if (existingSchedule) {
        results.push({
          assetId: asset.id,
          assetCode: asset.assetCode,
          skipped: true,
          reason: 'Depreciation already calculated for this month',
          schedule: existingSchedule,
        });
        continue;
      }

      const cost = Number(asset.cost);
      const salvage = Number(asset.salvageValue);
      const usefulMonths = asset.usefulLifeMonths;
      const currentBookValue = Number(asset.bookValue);
      const currentAccum = Number(asset.accumulatedDepreciation);

      const maxDepreciable = currentBookValue - salvage;
      if (maxDepreciable <= 0) {
        results.push({
          assetId: asset.id,
          assetCode: asset.assetCode,
          skipped: true,
          reason: 'Asset is fully depreciated to salvage value',
        });
        continue;
      }

      let monthlyDepreciation = 0;
      if (asset.depreciationMethod === DepreciationMethod.SLM) {
        // Straight-Line Method: (cost - salvage) / usefulLifeMonths
        monthlyDepreciation = (cost - salvage) / usefulMonths;
      } else {
        // Written Down Value (WDV) method: rate = 2 / usefulMonths * currentBookValue
        const rate = 2 / usefulMonths;
        monthlyDepreciation = currentBookValue * rate;
      }

      monthlyDepreciation = Math.round(monthlyDepreciation * 100) / 100;
      monthlyDepreciation = Math.min(monthlyDepreciation, maxDepreciable);

      if (monthlyDepreciation <= 0) {
        continue;
      }

      const newAccumulated = Math.round((currentAccum + monthlyDepreciation) * 100) / 100;
      const newBookValue = Math.round((currentBookValue - monthlyDepreciation) * 100) / 100;

      // Post GL Entry
      let glEntryId: string | undefined;
      try {
        const glEntry = await this.glService.createJournalEntry(
          {
            date: `${month}-01`,
            description: `Monthly Depreciation for Asset ${asset.assetCode} (${asset.name}) - ${month}`,
            reference: `DEP-${asset.assetCode}-${month}`,
            lines: [
              {
                accountCode: '6010',
                accountName: 'Depreciation Expense',
                debit: monthlyDepreciation,
                credit: 0,
                description: `Depreciation for ${asset.assetCode}`,
              },
              {
                accountCode: '1590',
                accountName: 'Accumulated Depreciation',
                debit: 0,
                credit: monthlyDepreciation,
                description: `Accumulated Depreciation for ${asset.assetCode}`,
              },
            ],
          },
          tenantId,
          userId,
        );
        glEntryId = glEntry.id;
      } catch (err: any) {
        this.logger.error(
          `Failed to post GL entry for depreciation of asset ${asset.assetCode}: ${err.message}`,
        );
      }

      // Create schedule record & update asset
      const [schedule] = await this.prisma.$transaction([
        this.prisma.depreciationSchedule.create({
          data: {
            assetId: asset.id,
            tenantId,
            month,
            depreciationAmount: monthlyDepreciation,
            accumulatedDepreciation: newAccumulated,
            bookValue: newBookValue,
            postedToGL: !!glEntryId,
            glEntryId,
          },
        }),
        this.prisma.fixedAsset.update({
          where: { id: asset.id },
          data: {
            accumulatedDepreciation: newAccumulated,
            bookValue: newBookValue,
          },
        }),
      ]);

      results.push({
        assetId: asset.id,
        assetCode: asset.assetCode,
        skipped: false,
        depreciationAmount: monthlyDepreciation,
        newBookValue,
        glEntryId,
        schedule,
      });
    }

    return {
      month,
      tenantId,
      processed: results.length,
      results,
    };
  }

  async disposeAsset(
    id: string,
    dto: DisposeFixedAssetDto,
    tenantId: string,
    userId?: string,
  ) {
    const asset = await this.findOne(id, tenantId);

    if (asset.status === AssetStatus.DISPOSED) {
      throw new BadRequestException('Asset is already disposed');
    }

    const salePrice = Number(dto.salePrice);
    const bookValue = Number(asset.bookValue);
    const cost = Number(asset.cost);
    const accumulatedDepreciation = Number(asset.accumulatedDepreciation);

    const gainLoss = Math.round((salePrice - bookValue) * 100) / 100;

    // Build balanced double-entry GL lines:
    // Debit Cash / Bank for salePrice
    // Debit Accumulated Depreciation
    // Credit Fixed Asset Cost
    // Credit Gain (if gain) OR Debit Loss (if loss)
    const lines: Array<{
      accountCode: string;
      accountName: string;
      debit: number;
      credit: number;
      description: string;
    }> = [];

    if (salePrice > 0) {
      lines.push({
        accountCode: '1010',
        accountName: 'Cash / Bank',
        debit: salePrice,
        credit: 0,
        description: `Proceeds from disposal of ${asset.assetCode}`,
      });
    }

    if (accumulatedDepreciation > 0) {
      lines.push({
        accountCode: '1590',
        accountName: 'Accumulated Depreciation',
        debit: accumulatedDepreciation,
        credit: 0,
        description: `Derecognition of accumulated depreciation for ${asset.assetCode}`,
      });
    }

    lines.push({
      accountCode: '1500',
      accountName: 'Fixed Assets - Cost',
      debit: 0,
      credit: cost,
      description: `Derecognition of original cost for ${asset.assetCode}`,
    });

    if (gainLoss > 0) {
      lines.push({
        accountCode: '4900',
        accountName: 'Gain on Asset Disposal',
        debit: 0,
        credit: gainLoss,
        description: `Net gain on sale of ${asset.assetCode}`,
      });
    } else if (gainLoss < 0) {
      lines.push({
        accountCode: '6900',
        accountName: 'Loss on Asset Disposal',
        debit: Math.abs(gainLoss),
        credit: 0,
        description: `Net loss on disposal of ${asset.assetCode}`,
      });
    }

    // Post GL Entry
    let glEntryId: string | undefined;
    try {
      const glEntry = await this.glService.createJournalEntry(
        {
          date: new Date(dto.disposalDate).toISOString(),
          description: `Disposal of Asset ${asset.assetCode} (${asset.name})`,
          reference: `DISP-${asset.assetCode}`,
          lines,
        },
        tenantId,
        userId,
      );
      glEntryId = glEntry.id;
    } catch (err: any) {
      this.logger.error(`GL Entry creation for disposal failed: ${err.message}`);
      throw new BadRequestException(`Failed to post GL entry: ${err.message}`);
    }

    // Save Disposal record and update Asset status in transaction
    const [disposal, updatedAsset] = await this.prisma.$transaction([
      this.prisma.assetDisposal.create({
        data: {
          assetId: asset.id,
          tenantId,
          disposalDate: new Date(dto.disposalDate),
          salePrice,
          bookValue,
          gainLoss,
          glEntryId,
          notes: dto.notes,
        },
      }),
      this.prisma.fixedAsset.update({
        where: { id: asset.id },
        data: {
          status: AssetStatus.DISPOSED,
          bookValue: 0,
        },
      }),
    ]);

    return {
      message: 'Asset disposed successfully',
      asset: updatedAsset,
      disposal,
      gainLoss,
      glEntryId,
    };
  }

  async getAssetRegisterReport(tenantId: string) {
    const assets = await this.prisma.fixedAsset.findMany({
      where: { tenantId },
      orderBy: { acquisitionDate: 'desc' },
      include: {
        disposals: true,
      },
    });

    const totalCost = assets.reduce((sum, a) => sum + Number(a.cost), 0);
    const totalAccumulated = assets.reduce(
      (sum, a) => sum + Number(a.accumulatedDepreciation),
      0,
    );
    const totalBookValue = assets.reduce((sum, a) => sum + Number(a.bookValue), 0);

    return {
      tenantId,
      totalAssets: assets.length,
      activeAssets: assets.filter((a) => a.status === AssetStatus.ACTIVE).length,
      disposedAssets: assets.filter((a) => a.status === AssetStatus.DISPOSED).length,
      summary: {
        totalCost: Math.round(totalCost * 100) / 100,
        totalAccumulatedDepreciation: Math.round(totalAccumulated * 100) / 100,
        totalBookValue: Math.round(totalBookValue * 100) / 100,
      },
      assets,
    };
  }

  async getDepreciationScheduleReport(tenantId: string, month?: string) {
    const where: any = { tenantId };
    if (month) {
      where.month = month;
    }

    const schedules = await this.prisma.depreciationSchedule.findMany({
      where,
      orderBy: [{ month: 'desc' }, { createdAt: 'desc' }],
      include: {
        asset: {
          select: {
            id: true,
            assetCode: true,
            name: true,
            category: true,
            cost: true,
          },
        },
      },
    });

    const totalDepreciation = schedules.reduce(
      (sum, s) => sum + Number(s.depreciationAmount),
      0,
    );

    return {
      tenantId,
      month: month || 'ALL',
      totalEntries: schedules.length,
      totalDepreciation: Math.round(totalDepreciation * 100) / 100,
      schedules,
    };
  }
}
