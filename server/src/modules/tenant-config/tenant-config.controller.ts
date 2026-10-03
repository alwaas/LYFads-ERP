import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateTenantConfigDto } from './dto/update-tenant-config.dto';
import { TenantConfigService } from './tenant-config.service';
import { FeatureFlag } from './decorators/feature-flag.decorator';
import { FeatureFlagGuard } from './guards/feature-flag.guard';

@Controller('tenant-config')
@UseGuards(JwtAuthGuard)
export class TenantConfigController {
  constructor(private readonly tenantConfigService: TenantConfigService) {}

  @Get()
  async getTenantConfig(@TenantId() tenantId: string) {
    return this.tenantConfigService.getTenantConfig(tenantId);
  }

  @Patch()
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  async updateTenantConfig(
    @TenantId() tenantId: string,
    @Body() dto: UpdateTenantConfigDto,
  ) {
    return this.tenantConfigService.updateTenantConfig(tenantId, dto);
  }

  @Get('features/:feature')
  async getFeatureStatus(
    @TenantId() tenantId: string,
    @Param('feature') feature: string,
  ) {
    const enabled = await this.tenantConfigService.isFeatureEnabled(
      tenantId,
      feature,
    );
    return { feature, enabled };
  }

  @Get('test/beta-reports')
  @UseGuards(FeatureFlagGuard)
  @FeatureFlag('betaReports')
  testBetaReports() {
    return { success: true, message: 'Beta reports access granted' };
  }

  @Get('test/advanced-payroll')
  @UseGuards(FeatureFlagGuard)
  @FeatureFlag('advancedPayroll')
  testAdvancedPayroll() {
    return { success: true, message: 'Advanced payroll access granted' };
  }
}
