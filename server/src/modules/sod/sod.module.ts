import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database';
import { ActivityLogsModule } from '../activity-logs/activity-logs.module';
import { SoDService } from './sod.service';

@Module({
  imports: [PrismaModule, ActivityLogsModule],
  providers: [SoDService],
  exports: [SoDService],
})
export class SodModule {}

