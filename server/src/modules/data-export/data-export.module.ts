import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DataExportService } from './data-export.service';
import { DataExportController } from './data-export.controller';

@Module({
  imports: [ConfigModule],
  controllers: [DataExportController],
  providers: [DataExportService],
  exports: [DataExportService],
})
export class DataExportModule {}

