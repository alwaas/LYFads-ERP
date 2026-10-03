import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from '../../database';
import { TenantBackupService } from './tenant-backup.service';
import { TenantExportJob } from './tenant-export.job';

@Module({
  imports: [ScheduleModule.forRoot(), PrismaModule],
  providers: [TenantBackupService, TenantExportJob],
  exports: [TenantBackupService],
})
export class BackupModule {}
