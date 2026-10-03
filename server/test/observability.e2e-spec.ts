import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database';
import { HealthService } from '../src/modules/health/health.service';
import { MetricsService } from '../src/modules/health/metrics.service';

describe('Observability & Health Checks (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let healthService: HealthService;
  let metricsService: MetricsService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    healthService = app.get(HealthService);
    metricsService = app.get(MetricsService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /health', () => {
    it('should return health status with database, redis, disk, and lifecycle checks without auth', async () => {
      const res = await request(app.getHttpServer())
        .get('/health')
        .expect(200);

      expect(res.body).toBeDefined();
      expect(['OK', 'DEGRADED']).toContain(res.body.status);
      expect(typeof res.body.uptimeSeconds).toBe('number');
      expect(typeof res.body.timestamp).toBe('string');

      // Database check
      expect(res.body.checks).toBeDefined();
      expect(res.body.checks.database).toBeDefined();
      expect(res.body.checks.database.status).toBe('UP');
      expect(typeof res.body.checks.database.latencyMs).toBe('number');

      // Redis check
      expect(res.body.checks.redis).toBeDefined();
      expect(['UP', 'DEGRADED']).toContain(res.body.checks.redis.status);
      expect(['redis', 'in-memory']).toContain(res.body.checks.redis.mode);

      // Disk check
      expect(res.body.checks.disk).toBeDefined();
      expect(['UP', 'DEGRADED']).toContain(res.body.checks.disk.status);
      expect(typeof res.body.checks.disk.freePercentage).toBe('number');

      // Lifecycle jobs check
      expect(res.body.checks.lifecycleJobs).toBeDefined();
      expect(['UP', 'DEGRADED']).toContain(res.body.checks.lifecycleJobs.status);
      expect(typeof res.body.checks.lifecycleJobs.hoursSinceLastRun).toBe('number');
    });

    it('should update lifecycle job timestamp when recorded', async () => {
      HealthService.recordLifecycleJobRun();
      const res = await request(app.getHttpServer())
        .get('/health')
        .expect(200);

      expect(res.body.checks.lifecycleJobs.hoursSinceLastRun).toBeLessThanOrEqual(0.1);
      expect(res.body.checks.lifecycleJobs.status).toBe('UP');
    });
  });

  describe('GET /metrics', () => {
    it('should return Prometheus formatted metrics without auth', async () => {
      const res = await request(app.getHttpServer())
        .get('/metrics')
        .expect(200);

      expect(res.headers['content-type']).toMatch(/text\/plain/);
      const body = res.text;

      // Verify custom metrics exist in output
      expect(body).toContain('http_requests_total');
      expect(body).toContain('http_request_duration_seconds');
      expect(body).toContain('tenant_active_count');
      expect(body).toContain('subscription_active_count');
    });

    it('should record http request count and duration in metrics', async () => {
      // Make a dummy request to /health to trigger middleware recording
      await request(app.getHttpServer()).get('/health').expect(200);

      const metricsRes = await request(app.getHttpServer())
        .get('/metrics')
        .expect(200);

      expect(metricsRes.text).toContain('http_requests_total');
      expect(metricsRes.text).toMatch(/http_requests_total\{.*path="\/health".*\}\s+\d+/);
    });

    it('should reflect active tenant and subscription counts in gauges', async () => {
      // Create an active tenant
      const slug = `obs-test-tenant-${Date.now()}`;
      const tenant = await prisma.tenant.create({
        data: {
          name: 'Observability Test Tenant',
          slug,
          status: 'ACTIVE',
        },
      });

      // Fetch metrics
      const metricsRes = await request(app.getHttpServer())
        .get('/metrics')
        .expect(200);

      expect(metricsRes.text).toMatch(/tenant_active_count\s+[1-9]\d*/);

      // Cleanup
      await prisma.tenant.delete({
        where: { id: tenant.id },
      });
    });
  });
});
