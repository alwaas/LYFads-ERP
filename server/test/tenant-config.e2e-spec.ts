import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database';

describe('Tenant Configuration & Feature Flags (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;

  let tenantAId: string;
  let tenantBId: string;

  let adminAToken: string;
  let adminAId: string;

  let employeeAToken: string;
  let employeeAId: string;

  let adminBToken: string;
  let adminBId: string;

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
    jwtService = app.get(JwtService);

    const secret =
      process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production';

    // Tenant A
    const tenantA = await prisma.tenant.create({
      data: {
        name: 'Config Tenant A',
        slug: `config-tenant-a-${Date.now()}`,
      },
    });
    tenantAId = tenantA.id;

    // Tenant B
    const tenantB = await prisma.tenant.create({
      data: {
        name: 'Config Tenant B',
        slug: `config-tenant-b-${Date.now()}`,
      },
    });
    tenantBId = tenantB.id;

    // Admin in Tenant A
    const adminA = await prisma.user.create({
      data: {
        fullName: 'Admin Tenant A',
        email: `admin-a-${Date.now()}@example.com`,
        password: 'password123',
        role: UserRole.ADMIN,
        tenantId: tenantAId,
      },
    });
    adminAId = adminA.id;
    adminAToken = jwtService.sign(
      { sub: adminA.id, email: adminA.email, role: adminA.role, tenantId: tenantAId },
      { secret },
    );

    // Employee in Tenant A
    const empA = await prisma.user.create({
      data: {
        fullName: 'Employee Tenant A',
        email: `emp-a-${Date.now()}@example.com`,
        password: 'password123',
        role: UserRole.EMPLOYEE,
        tenantId: tenantAId,
      },
    });
    employeeAId = empA.id;
    employeeAToken = jwtService.sign(
      { sub: empA.id, email: empA.email, role: empA.role, tenantId: tenantAId },
      { secret },
    );

    // Admin in Tenant B
    const adminB = await prisma.user.create({
      data: {
        fullName: 'Admin Tenant B',
        email: `admin-b-${Date.now()}@example.com`,
        password: 'password123',
        role: UserRole.ADMIN,
        tenantId: tenantBId,
      },
    });
    adminBId = adminB.id;
    adminBToken = jwtService.sign(
      { sub: adminB.id, email: adminB.email, role: adminB.role, tenantId: tenantBId },
      { secret },
    );
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { id: { in: [adminAId, employeeAId, adminBId] } },
    });
    await prisma.tenantConfig.deleteMany({
      where: { tenantId: { in: [tenantAId, tenantBId] } },
    });
    await prisma.tenant.deleteMany({
      where: { id: { in: [tenantAId, tenantBId] } },
    });
    await app.close();
  });

  describe('10.1 & 10.4: GET /tenant-config - Retrieval & Defaults', () => {
    it('should return default tenant config when none has been explicitly set', async () => {
      const res = await request(app.getHttpServer())
        .get('/tenant-config')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(200);

      const config = res.body.data || res.body;
      expect(config.fiscalYearStart).toBe('04-01');
      expect(config.baseCurrency).toBe('USD');
      expect(config.allowNegativeStock).toBe(false);
      expect(config.featureFlags).toBeDefined();
      expect(config.featureFlags.fixedAssets).toBe(true);
      expect(config.featureFlags.advancedPayroll).toBe(false);
      expect(config.featureFlags.betaReports).toBe(true);
    });

    it('should allow employees to read tenant configuration', async () => {
      const res = await request(app.getHttpServer())
        .get('/tenant-config')
        .set('Authorization', `Bearer ${employeeAToken}`)
        .expect(200);

      const config = res.body.data || res.body;
      expect(config.baseCurrency).toBe('USD');
    });
  });

  describe('10.2 & 10.4: GET /tenant-config/features/:feature - Single Feature Status', () => {
    it('should return enabled: true for an enabled feature flag', async () => {
      const res = await request(app.getHttpServer())
        .get('/tenant-config/features/fixedAssets')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(200);

      const data = res.body.data || res.body;
      expect(data.feature).toBe('fixedAssets');
      expect(data.enabled).toBe(true);
    });

    it('should return enabled: false for a disabled feature flag', async () => {
      const res = await request(app.getHttpServer())
        .get('/tenant-config/features/advancedPayroll')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(200);

      const data = res.body.data || res.body;
      expect(data.feature).toBe('advancedPayroll');
      expect(data.enabled).toBe(false);
    });

    it('should return enabled: false for an unknown feature flag', async () => {
      const res = await request(app.getHttpServer())
        .get('/tenant-config/features/nonExistentFeature')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(200);

      const data = res.body.data || res.body;
      expect(data.feature).toBe('nonExistentFeature');
      expect(data.enabled).toBe(false);
    });
  });

  describe('10.3: FeatureFlagGuard & @FeatureFlag Decorator Enforcement', () => {
    it('should allow access to endpoint when feature flag is enabled', async () => {
      // betaReports is true by default
      const res = await request(app.getHttpServer())
        .get('/tenant-config/test/beta-reports')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(200);

      const data = res.body.data || res.body;
      expect(data.success).toBe(true);
      expect(data.message).toContain('Beta reports access granted');
    });

    it('should REJECT request with 403 Forbidden when feature flag is disabled', async () => {
      // advancedPayroll is false by default
      const res = await request(app.getHttpServer())
        .get('/tenant-config/test/advanced-payroll')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(403);

      const body = res.body;
      const message = body.message || body;
      expect(JSON.stringify(message)).toContain(
        "Feature 'advancedPayroll' not enabled for your plan/tenant",
      );
    });
  });

  describe('10.4: PATCH /tenant-config - Config & Feature Flag Updates', () => {
    it('should reject non-admin from updating tenant configuration (403 Forbidden)', async () => {
      await request(app.getHttpServer())
        .patch('/tenant-config')
        .set('Authorization', `Bearer ${employeeAToken}`)
        .send({
          baseCurrency: 'EUR',
        })
        .expect(403);
    });

    it('should allow admin to update settings and toggle feature flags', async () => {
      const updateRes = await request(app.getHttpServer())
        .patch('/tenant-config')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          baseCurrency: 'EUR',
          allowNegativeStock: true,
          featureFlags: {
            advancedPayroll: true,
            betaReports: false,
          },
        })
        .expect(200);

      const updated = updateRes.body.data || updateRes.body;
      expect(updated.baseCurrency).toBe('EUR');
      expect(updated.allowNegativeStock).toBe(true);
      expect(updated.featureFlags.advancedPayroll).toBe(true);
      expect(updated.featureFlags.betaReports).toBe(false);

      // Now advancedPayroll endpoint should SUCCEED
      await request(app.getHttpServer())
        .get('/tenant-config/test/advanced-payroll')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(200);

      // And betaReports endpoint should now be FORBIDDEN
      const resBeta = await request(app.getHttpServer())
        .get('/tenant-config/test/beta-reports')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(403);

      expect(JSON.stringify(resBeta.body)).toContain(
        "Feature 'betaReports' not enabled for your plan/tenant",
      );
    });
  });

  describe('Multi-tenant Isolation of Configuration and Feature Flags', () => {
    it('should maintain independent configs between Tenant A and Tenant B', async () => {
      // Tenant B still has defaults
      const resB = await request(app.getHttpServer())
        .get('/tenant-config')
        .set('Authorization', `Bearer ${adminBToken}`)
        .expect(200);

      const configB = resB.body.data || resB.body;
      expect(configB.baseCurrency).toBe('USD'); // Default, unaffected by Tenant A's EUR change
      expect(configB.featureFlags.advancedPayroll).toBe(false); // Default, unaffected by Tenant A's change
      expect(configB.featureFlags.betaReports).toBe(true); // Default, unaffected by Tenant A's change

      // In Tenant B, beta-reports succeeds and advanced-payroll fails
      await request(app.getHttpServer())
        .get('/tenant-config/test/beta-reports')
        .set('Authorization', `Bearer ${adminBToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .get('/tenant-config/test/advanced-payroll')
        .set('Authorization', `Bearer ${adminBToken}`)
        .expect(403);
    });
  });
});
