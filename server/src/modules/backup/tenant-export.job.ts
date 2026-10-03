import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { TenantBackupService } from './tenant-backup.service';

@Injectable()
export class TenantExportJob {
  private readonly logger = new Logger(TenantExportJob.name);

  constructor(private readonly backupService: TenantBackupService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async handleCron() {
    this.logger.log('Executing hourly tenant backup logical exports...');
    const startTime = Date.now();
    try {
      const results = await this.backupService.exportAllTenants();
      const totalRecords = results.reduce((acc, r) => acc + r.recordCount, 0);
      const totalBytes = results.reduce((acc, r) => acc + r.sizeBytes, 0);
      this.logger.log(
        `Hourly tenant backup completed in ${Date.now() - startTime}ms. Exported ${results.length} tenants, ${totalRecords} records, ${totalBytes} bytes.`,
      );
    } catch (err: any) {
      this.logger.error(
        `Hourly tenant export job encountered error: ${err.message}`,
        err.stack,
      );
    }
  }
}
