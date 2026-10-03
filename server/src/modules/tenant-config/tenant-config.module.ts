import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database';
import { TenantConfigController } from './tenant-config.controller';
import { TenantConfigService } from './tenant-config.service';
import { FeatureFlagGuard } from './guards/feature-flag.guard';

@Module({
  imports: [PrismaModule],
  controllers: [TenantConfigController],
  providers: [TenantConfigService, FeatureFlagGuard],
  exports: [TenantConfigService, FeatureFlagGuard],
})
export class TenantConfigModule {}
