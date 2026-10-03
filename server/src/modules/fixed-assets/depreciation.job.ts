import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { FixedAssetsService } from './fixed-assets.service';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class DepreciationJob {
  private readonly logger = new Logger(DepreciationJob.name);

  constructor(
    private readonly fixedAssetsService: FixedAssetsService,
    private readonly prisma: PrismaService,
  ) {}

  @Cron(CronExpression.EVERY_1ST_DAY_OF_MONTH_AT_MIDNIGHT)
  async handleMonthlyDepreciation() {
    const currentMonth = new Date().toISOString().substring(0, 7);
    this.logger.log(`Executing scheduled monthly depreciation for month: ${currentMonth}...`);

    try {
      const tenants = await this.prisma.tenant.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, name: true },
      });

      for (const tenant of tenants) {
        try {
          await this.fixedAssetsService.runDepreciationForMonth(tenant.id, currentMonth);
        } catch (err: any) {
          this.logger.error(`Depreciation job failed for tenant ${tenant.id}: ${err.message}`);
        }
      }

      this.logger.log(`Monthly depreciation job completed for ${tenants.length} tenants.`);
    } catch (err: any) {
      this.logger.error(`Error in DepreciationJob: ${err.message}`, err.stack);
    }
  }
}
