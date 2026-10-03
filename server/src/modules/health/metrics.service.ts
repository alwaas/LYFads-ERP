import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database';
import {
  Registry,
  Counter,
  Histogram,
  Gauge,
  collectDefaultMetrics,
} from 'prom-client';

@Injectable()
export class MetricsService {
  private readonly logger = new Logger(MetricsService.name);
  private readonly registry: Registry;

  public readonly httpRequestsTotal: Counter<string>;
  public readonly httpRequestDurationSeconds: Histogram<string>;
  public readonly tenantActiveGauge: Gauge<string>;
  public readonly subscriptionActiveGauge: Gauge<string>;

  constructor(private readonly prisma: PrismaService) {
    this.registry = new Registry();

    // Default node metrics (cpu, memory, event loop)
    collectDefaultMetrics({ register: this.registry });

    // Counter: http_requests_total
    this.httpRequestsTotal = new Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests processed by LYFADS ERP',
      labelNames: ['method', 'path', 'status'],
      registers: [this.registry],
    });

    // Histogram: http_request_duration_seconds
    this.httpRequestDurationSeconds = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds for LYFADS ERP',
      labelNames: ['method', 'path', 'status'],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [this.registry],
    });

    // Gauge: tenant_active_count
    this.tenantActiveGauge = new Gauge({
      name: 'tenant_active_count',
      help: 'Total number of currently active tenants in the system',
      registers: [this.registry],
    });

    // Gauge: subscription_active_count
    this.subscriptionActiveGauge = new Gauge({
      name: 'subscription_active_count',
      help: 'Total number of currently active subscriptions in the system',
      registers: [this.registry],
    });
  }

  recordHttpRequest(
    method: string,
    path: string,
    status: number | string,
    durationSeconds: number,
  ): void {
    const statusStr = status.toString();
    const normalizedPath = this.normalizePath(path);

    this.httpRequestsTotal.inc({
      method,
      path: normalizedPath,
      status: statusStr,
    });

    this.httpRequestDurationSeconds.observe(
      {
        method,
        path: normalizedPath,
        status: statusStr,
      },
      durationSeconds,
    );
  }

  normalizePath(path: string): string {
    if (!path) return '/';
    // Remove query params
    const cleanPath = path.split('?')[0];

    return cleanPath
      // Replace UUIDs
      .replace(
        /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
        ':id',
      )
      // Replace CUIDs (c + 24 alphanumeric)
      .replace(/c[a-z0-9]{24}/gi, ':id')
      // Replace numeric IDs (/123)
      .replace(/\/\d+(?=\/|$)/g, '/:id');
  }

  async getMetrics(): Promise<string> {
    try {
      const activeTenants = await this.prisma.tenant.count({
        where: { status: 'ACTIVE' },
      });
      this.tenantActiveGauge.set(activeTenants);

      const activeSubscriptions = await this.prisma.subscription.count({
        where: { status: 'ACTIVE' },
      });
      this.subscriptionActiveGauge.set(activeSubscriptions);
    } catch (err: any) {
      this.logger.warn(
        `Failed to collect live gauge metrics: ${err.message}`,
      );
    }

    return this.registry.metrics();
  }

  getContentType(): string {
    return this.registry.contentType;
  }
}

