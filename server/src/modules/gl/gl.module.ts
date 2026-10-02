import { Module } from '@nestjs/common';
import { GlController } from './gl.controller';
import { GlService } from './gl.service';
import { PrismaModule } from '../../database';

@Module({
  imports: [PrismaModule],
  controllers: [GlController],
  providers: [GlService],
  exports: [GlService],
})
export class GlModule {}
