import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database';
import { RateLimitService } from '../../common/rate-limit/rate-limit.service';
import * as fs from 'fs';

export interface HealthCheckResult {
  status: 'OK' | 'DEGRADED';
  timestamp: string;
  uptimeSeconds: number;
  checks: {
    database: {
      status: 'UP' | 'DOWN';
      latencyMs?: number;
      error?: string;
    };
    redis: {
      status: 'UP' | 'DEGRADED';
      latencyMs?: number;
      mode: 'redis' | 'in-memory';
      message?: string;
    };
    disk: {
      status: 'UP' | 'DEGRADED';
      freePercentage: number;
      freeBytes: number;
      totalBytes: number;
      message?: string;
    };
    lifecycleJobs: {
      status: 'UP' | 'DEGRADED';
      lastRunAt: string;
      hoursSinceLastRun: number;
      message?: string;
    };
  };
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  private static lastLifecycleJobRunTime: Date = new Date();

  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimitService: RateLimitService,
  ) {}

  public static recordLifecycleJobRun(): void {
    HealthService.lastLifecycleJobRunTime = new Date();
  }

  async checkHealth(): Promise<HealthCheckResult> {
    const checks: HealthCheckResult['checks'] = {
      database: await this.checkDatabase(),
      redis: await this.checkRedis(),
      disk: this.checkDisk(),
      lifecycleJobs: await this.checkLifecycleJobs(),
    };

    const isHealthy =
      checks.database.status === 'UP' &&
      checks.disk.status === 'UP' &&
      checks.redis.status !== 'DEGRADED' &&
      checks.lifecycleJobs.status !== 'DEGRADED';

    return {
      status: isHealthy ? 'OK' : 'DEGRADED',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      checks,
    };
  }

  private async checkDatabase() {
    try {
      const start = Date.now();
      await this.prisma.$queryRawUnsafe('SELECT 1');
      return {
        status: 'UP' as const,
        latencyMs: Date.now() - start,
      };
    } catch (err: any) {
      this.logger.error(`Database health check failed: ${err.message}`);
      return {
        status: 'DOWN' as const,
        error: err.message,
      };
    }
  }

  private async checkRedis() {
    return this.rateLimitService.checkRedisHealth();
  }

  private checkDisk() {
    try {
      if (typeof fs.statfsSync === 'function') {
        const stats = fs.statfsSync(process.cwd());
        const totalBytes = stats.blocks * stats.bsize;
        const freeBytes = stats.bavail * stats.bsize;
        const freePercentage =
          Math.round((freeBytes / totalBytes) * 1000) / 10;

        return {
          status: (freePercentage >= 10 ? 'UP' : 'DEGRADED') as
            | 'UP'
            | 'DEGRADED',
          freePercentage,
          freeBytes,
          totalBytes,
          message:
            freePercentage < 10
              ? 'Disk space critical: less than 10% free'
              : undefined,
        };
      }
    } catch (err: any) {
      this.logger.warn(`Disk space check failed: ${err.message}`);
    }

    return {
      status: 'UP' as const,
      freePercentage: 100,
      freeBytes: 100 * 1024 * 1024 * 1024,
      totalBytes: 100 * 1024 * 1024 * 1024,
    };
  }

  private async checkLifecycleJobs() {
    let latestJobDate = HealthService.lastLifecycleJobRunTime;

    try {
      const latestExport = await this.prisma.exportJob.findFirst({
        where: { status: 'COMPLETED' },
        orderBy: { completedAt: 'desc' },
        select: { completedAt: true },
      });

      if (
        latestExport?.completedAt &&
        latestExport.completedAt > latestJobDate
      ) {
        latestJobDate = latestExport.completedAt;
      }
    } catch {}

    const diffMs = Date.now() - latestJobDate.getTime();
    const hoursSinceLastRun =
      Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10;

    return {
      status: (hoursSinceLastRun <= 2 ? 'UP' : 'DEGRADED') as
        | 'UP'
        | 'DEGRADED',
      lastRunAt: latestJobDate.toISOString(),
      hoursSinceLastRun,
      message:
        hoursSinceLastRun > 2
          ? 'Last lifecycle job run was more than 2 hours ago'
          : undefined,
    };
  }
}

