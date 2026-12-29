import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { DEFAULT_TENANT_CONFIG, TenantConfigService } from './tenant-config.service';
import { FeatureFlagGuard } from './guards/feature-flag.guard';
import { PrismaService } from '../../database';

describe('TenantConfigService & FeatureFlagGuard', () => {
  let service: TenantConfigService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      tenantConfig: {
        findUnique: jest.fn(),
        create: jest.fn(),
        upsert: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantConfigService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<TenantConfigService>(TenantConfigService);
  });

  it('should initialize default config when tenant has no config row yet', async () => {
    prisma.tenantConfig.findUnique.mockResolvedValue(null);
    prisma.tenantConfig.create.mockResolvedValue({ config: DEFAULT_TENANT_CONFIG });

    const cfg = await service.getTenantConfig('tenant-new');
    expect(cfg.baseCurrency).toBe('USD');
    expect(cfg.featureFlags.fixedAssets).toBe(true);
  });

  it('should merge updated featureFlags cleanly with existing config', async () => {
    prisma.tenantConfig.findUnique.mockResolvedValue({
      config: {
        fiscalYearStart: '01-01',
        baseCurrency: 'EUR',
        allowNegativeStock: false,
        featureFlags: { fixedAssets: true, advancedPayroll: false },
      },
    });
    prisma.tenantConfig.upsert.mockImplementation(async ({ create }: any) => ({
      config: create.config,
    }));

    const updated = await service.updateTenantConfig('tenant-1', {
      featureFlags: { advancedPayroll: true },
    });

    expect(updated.baseCurrency).toBe('EUR');
    expect(updated.featureFlags.fixedAssets).toBe(true);
    expect(updated.featureFlags.advancedPayroll).toBe(true);
  });

  describe('FeatureFlagGuard', () => {
    it('should allow access when feature flag is enabled and block when disabled', async () => {
      const reflector = new Reflector();
      const guard = new FeatureFlagGuard(reflector, service);
      const mockCtx = {
        getHandler: jest.fn(),
        getClass: jest.fn(),
        switchToHttp: () => ({ getRequest: () => ({ user: { tenantId: 't1' } }) }),
      } as unknown as ExecutionContext;

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('fixedAssets');
      jest.spyOn(service, 'isFeatureEnabled').mockResolvedValueOnce(true).mockResolvedValueOnce(false);

      expect(await guard.canActivate(mockCtx)).toBe(true);
      await expect(guard.canActivate(mockCtx)).rejects.toThrow(ForbiddenException);
    });
  });
});
