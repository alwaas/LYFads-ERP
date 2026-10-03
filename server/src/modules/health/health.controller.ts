import { Controller, Get, Res, VERSION_NEUTRAL } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { HealthService } from './health.service';
import { MetricsService } from './metrics.service';

@Controller({ version: VERSION_NEUTRAL })
export class HealthController {
  constructor(
    private readonly healthService: HealthService,
    private readonly metricsService: MetricsService,
  ) {}

  @Public()
  @Get('health')
  async getHealth(@Res() res: Response) {
    const health = await this.healthService.checkHealth();
    return res.status(200).json(health);
  }

  @Public()
  @Get('metrics')
  async getMetrics(@Res() res: Response) {
    const metrics = await this.metricsService.getMetrics();
    res.setHeader('Content-Type', this.metricsService.getContentType());
    return res.send(metrics);
  }
}

