import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database';
import { GlModule } from '../gl/gl.module';
import { FixedAssetsService } from './fixed-assets.service';
import {
  FixedAssetsController,
  FixedAssetsReportsController,
} from './fixed-assets.controller';
import { DepreciationJob } from './depreciation.job';

@Module({
  imports: [PrismaModule, GlModule],
  controllers: [FixedAssetsController, FixedAssetsReportsController],
  providers: [FixedAssetsService, DepreciationJob],
  exports: [FixedAssetsService],
})
export class FixedAssetsModule {}
