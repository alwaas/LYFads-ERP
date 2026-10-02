import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { SubscriptionTier, SubscriptionStatus } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database';
import { RateLimitService } from '../src/common/rate-limit/rate-limit.service';

describe('Per-Tenant Rate Limiting (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let rateLimitService: RateLimitService;
  let jwtService: JwtService;

  let tenantAId: string;
  let tenantBId: string;
  let tenantEnterpriseId: string;
  let tenantAToken: string;
  let tenantBToken: string;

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
    rateLimitService = app.get(RateLimitService);
    jwtService = app.get(JwtService);

    // Create Tenant A (Starter by default)
    const tenantA = await prisma.tenant.create({
      data: {
        name: 'Rate Limit Tenant A',
        slug: `rl-tenant-a-${Date.now()}`,
      },
    });
    tenantAId = tenantA.id;

    // Create Tenant B (Business)
    const tenantB = await prisma.tenant.create({
      data: {
        name: 'Rate Limit Tenant B',
        slug: `rl-tenant-b-${Date.now()}`,
      },
    });
    tenantBId = tenantB.id;

    await prisma.subscription.create({
      data: {
        subscriptionId: `sub_biz_${Date.now()}`,
        tenantId: tenantBId,
        tier: SubscriptionTier.BUSINESS,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      },
    });

    // Create Tenant Enterprise
    const tenantEnt = await prisma.tenant.create({
      data: {
        name: 'Rate Limit Tenant Enterprise',
        slug: `rl-tenant-ent-${Date.now()}`,
      },
    });
    tenantEnterpriseId = tenantEnt.id;

    await prisma.subscription.create({
      data: {
        subscriptionId: `sub_ent_${Date.now()}`,
        tenantId: tenantEnterpriseId,
        tier: SubscriptionTier.ENTERPRISE,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      },
    });

    // Generate JWT tokens containing tenantId
    tenantAToken = jwtService.sign(
      { sub: 'user-a-1', email: 'user-a@example.com', role: 'ADMIN', tenantId: tenantAId },
      { secret: process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production' },
    );

    tenantBToken = jwtService.sign(
      { sub: 'user-b-1', email: 'user-b@example.com', role: 'ADMIN', tenantId: tenantBId },
      { secret: process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production' },
    );
  });

  afterAll(async () => {
    try {
      await prisma.subscription.deleteMany({
        where: { tenantId: { in: [tenantAId, tenantBId, tenantEnterpriseId] } },
      });
      await prisma.tenant.deleteMany({
        where: { id: { in: [tenantAId, tenantBId, tenantEnterpriseId] } },
      });
    } catch (_) {}
    await app.close();
  });

  beforeEach(async () => {
    // Reset limits and buckets before each test
    rateLimitService.clearLimitOverride(tenantAId);
    rateLimitService.clearLimitOverride(tenantBId);
    rateLimitService.clearLimitOverride(tenantEnterpriseId);
    await rateLimitService.resetBucket(tenantAId);
    await rateLimitService.resetBucket(tenantBId);
    await rateLimitService.resetBucket(tenantEnterpriseId);
  });

  describe('3.1 Plan-based Limits & Headers', () => {
    it('should assign Starter tier limit (100 req/min) by default and attach rate limit headers', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`);

      expect(res.headers['x-ratelimit-limit']).toBe('100');
      expect(res.headers['x-ratelimit-remaining']).toBe('99');
    });

    it('should assign Business tier limit (1000 req/min) for Business subscriptions', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantBToken}`);

      expect(res.headers['x-ratelimit-limit']).toBe('1000');
      expect(res.headers['x-ratelimit-remaining']).toBe('999');
    });

    it('should assign Enterprise tier limit (5000 req/min) for Enterprise subscriptions', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('x-tenant-id', tenantEnterpriseId);

      expect(res.headers['x-ratelimit-limit']).toBe('5000');
      expect(res.headers['x-ratelimit-remaining']).toBe('4999');
    });
  });

  describe('3.2 Soft Limit Warning (80% Usage)', () => {
    it('should add X-RateLimit-Warning header when usage reaches 80%', async () => {
      // Set limit override to 5 for easy threshold verification
      rateLimitService.setLimitOverride(tenantAId, 5);

      // Request 1: remaining = 4 (20% used)
      const res1 = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`);
      expect(res1.headers['x-ratelimit-remaining']).toBe('4');
      expect(res1.headers['x-ratelimit-warning']).toBeUndefined();

      // Request 2: remaining = 3 (40% used)
      const res2 = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`);
      expect(res2.headers['x-ratelimit-remaining']).toBe('3');
      expect(res2.headers['x-ratelimit-warning']).toBeUndefined();

      // Request 3: remaining = 2 (60% used)
      const res3 = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`);
      expect(res3.headers['x-ratelimit-remaining']).toBe('2');
      expect(res3.headers['x-ratelimit-warning']).toBeUndefined();

      // Request 4: remaining = 1 (80% used -> remaining <= 20% of 5 = 1)
      const res4 = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`);
      expect(res4.headers['x-ratelimit-remaining']).toBe('1');
      expect(res4.headers['x-ratelimit-warning']).toBe('approaching-limit');

      // Request 5: remaining = 0 (100% used)
      const res5 = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`);
      expect(res5.headers['x-ratelimit-remaining']).toBe('0');
      expect(res5.headers['x-ratelimit-warning']).toBe('approaching-limit');
    });
  });

  describe('3.3 Rate Limit Exhaustion (429 & Retry-After)', () => {
    it('should return 429 with Retry-After header when rate limit is exceeded', async () => {
      rateLimitService.setLimitOverride(tenantAId, 2);

      // Request 1: Allowed
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`)
        .expect((res) => {
          expect(res.headers['x-ratelimit-remaining']).toBe('1');
        });

      // Request 2: Allowed
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`)
        .expect((res) => {
          expect(res.headers['x-ratelimit-remaining']).toBe('0');
        });

      // Request 3: Blocked (429 Too Many Requests)
      const blockedRes = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`)
        .expect(429);

      expect(blockedRes.body.statusCode).toBe(429);
      expect(blockedRes.body.message).toBe('Too Many Requests');
      expect(blockedRes.headers['retry-after']).toBeDefined();
      expect(parseInt(blockedRes.headers['retry-after'], 10)).toBeGreaterThan(0);
      expect(blockedRes.headers['x-ratelimit-remaining']).toBe('0');
      expect(blockedRes.headers['x-ratelimit-limit']).toBe('2');
    });
  });

  describe('3.4 Independent Tenant Buckets', () => {
    it('should isolate rate limits so Tenant B is not blocked when Tenant A exceeds quota', async () => {
      // Restrict Tenant A to 2 requests
      rateLimitService.setLimitOverride(tenantAId, 2);
      rateLimitService.setLimitOverride(tenantBId, 100);

      // Exhaust Tenant A
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`);

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`);

      // Tenant A is now blocked with 429
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`)
        .expect(429);

      // Tenant B can still make requests successfully with full bucket
      const resB = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantBToken}`);

      expect(resB.status).not.toBe(429);
      expect(resB.headers['x-ratelimit-limit']).toBe('100');
      expect(resB.headers['x-ratelimit-remaining']).toBe('99');
    });

    it('should reset bucket cleanly when requested', async () => {
      rateLimitService.setLimitOverride(tenantAId, 1);

      // Consume token
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`);

      // Now blocked
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`)
        .expect(429);

      // Reset bucket for Tenant A
      await rateLimitService.resetBucket(tenantAId);

      // Now allowed again
      const resAfterReset = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${tenantAToken}`);

      expect(resAfterReset.status).not.toBe(429);
      expect(resAfterReset.headers['x-ratelimit-remaining']).toBe('0');
    });
  });
});
