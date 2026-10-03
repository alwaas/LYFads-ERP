import { Injectable, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import { MetricsService } from './metrics.service';

@Injectable()
export class MetricsMiddleware implements NestMiddleware {
  constructor(private readonly metricsService: MetricsService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const start = process.hrtime();

    res.on('finish', () => {
      const diff = process.hrtime(start);
      const durationSeconds = diff[0] + diff[1] / 1e9;
      const path = req.baseUrl || req.path || req.originalUrl || '/';

      if (!path.startsWith('/uploads/')) {
        this.metricsService.recordHttpRequest(
          req.method,
          path,
          res.statusCode,
          durationSeconds,
        );
      }
    });

    next();
  }
}

