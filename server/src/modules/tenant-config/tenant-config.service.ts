import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database';
import { UpdateTenantConfigDto } from './dto/update-tenant-config.dto';

export interface TenantConfigData {
  fiscalYearStart: string;
  baseCurrency: string;
  allowNegativeStock: boolean;
  featureFlags: Record<string, boolean>;
}

export const DEFAULT_TENANT_CONFIG: TenantConfigData = {
  fiscalYearStart: '04-01',
  baseCurrency: 'USD',
  allowNegativeStock: false,
  featureFlags: {
    fixedAssets: true,
    advancedPayroll: false,
    betaReports: true,
  },
};

@Injectable()
export class TenantConfigService {
  constructor(private readonly prisma: PrismaService) {}

  async getTenantConfig(tenantId: string): Promise<TenantConfigData> {
    const record = await this.prisma.tenantConfig.findUnique({
      where: { tenantId },
    });

    if (!record) {
      const created = await this.prisma.tenantConfig.create({
        data: {
          tenantId,
          config: DEFAULT_TENANT_CONFIG as any,
        },
      });
      return created.config as unknown as TenantConfigData;
    }

    const raw = (record.config || {}) as any;
    return {
      fiscalYearStart:
        raw.fiscalYearStart || DEFAULT_TENANT_CONFIG.fiscalYearStart,
      baseCurrency: raw.baseCurrency || DEFAULT_TENANT_CONFIG.baseCurrency,
      allowNegativeStock:
        typeof raw.allowNegativeStock === 'boolean'
          ? raw.allowNegativeStock
          : DEFAULT_TENANT_CONFIG.allowNegativeStock,
      featureFlags: {
        ...DEFAULT_TENANT_CONFIG.featureFlags,
        ...(raw.featureFlags || {}),
      },
    };
  }

  async updateTenantConfig(
    tenantId: string,
    dto: UpdateTenantConfigDto,
  ): Promise<TenantConfigData> {
    const current = await this.getTenantConfig(tenantId);

    const merged: TenantConfigData = {
      fiscalYearStart: dto.fiscalYearStart ?? current.fiscalYearStart,
      baseCurrency: dto.baseCurrency ?? current.baseCurrency,
      allowNegativeStock: dto.allowNegativeStock ?? current.allowNegativeStock,
      featureFlags: {
        ...current.featureFlags,
        ...(dto.featureFlags || {}),
      },
    };

    const updated = await this.prisma.tenantConfig.upsert({
      where: { tenantId },
      create: {
        tenantId,
        config: merged as any,
      },
      update: {
        config: merged as any,
      },
    });

    return updated.config as unknown as TenantConfigData;
  }

  async isFeatureEnabled(tenantId: string, flagKey: string): Promise<boolean> {
    const config = await this.getTenantConfig(tenantId);
    return Boolean(config.featureFlags?.[flagKey]);
  }
}
