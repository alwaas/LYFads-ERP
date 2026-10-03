import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database';
import { handleApiVersioning } from '../src/common/versioning/api-versioning.middleware';

describe('API Versioning & Deprecation Notices (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;

  let tenantId: string;
  let userId: string;
  let token: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api', { exclude: ['health', 'metrics'] });
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    app.use(handleApiVersioning);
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

    const tenant = await prisma.tenant.create({
      data: {
        name: 'Versioning Test Tenant',
        slug: `ver-tenant-${Date.now()}`,
      },
    });
    tenantId = tenant.id;

    const user = await prisma.user.create({
      data: {
        fullName: 'Versioning User',
        email: `versioning-${Date.now()}@example.com`,
        password: 'password123',
        role: UserRole.ADMIN,
        tenantId,
      },
    });
    userId = user.id;

    token = jwtService.sign(
      { sub: user.id, email: user.email, role: user.role, tenantId },
      { secret },
    );
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await app.close();
  });

  describe('9.1 & 9.4: /api/v1/... Routes', () => {
    it('GET /api/v1/invoices should work and NOT have Deprecation header', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/invoices')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.headers['x-api-version']).toBe('1');
      expect(res.headers['deprecation']).toBeUndefined();
      expect(res.headers['sunset']).toBeUndefined();
    });

    it('GET /api/v1/payments should work and return X-API-Version: 1', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/payments')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.headers['x-api-version']).toBe('1');
      expect(res.headers['deprecation']).toBeUndefined();
    });
  });

  describe('9.4: /api/v2/... Routes (Future version returning 404)', () => {
    it('GET /api/v2/invoices should return 404 Not Found until v2 is implemented', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v2/invoices')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(res.body.statusCode).toBe(404);
    });

    it('GET /api/v2/payments should return 404 Not Found', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v2/payments')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(res.body.statusCode).toBe(404);
    });
  });

  describe('9.3: Deprecation Notices for Legacy / Old Versions', () => {
    it('GET /invoices (unversioned route) should work but include Deprecation and Sunset headers', async () => {
      const res = await request(app.getHttpServer())
        .get('/invoices')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.headers['deprecation']).toBe('true');
      expect(res.headers['sunset']).toBe('2027-04-01');
    });

    it('GET /api/invoices (unversioned with /api prefix) should work and include Deprecation and Sunset headers', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/invoices')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.headers['deprecation']).toBe('true');
      expect(res.headers['sunset']).toBe('2027-04-01');
    });

    it('GET /payments should include Deprecation: true, Sunset: 2027-04-01', async () => {
      const res = await request(app.getHttpServer())
        .get('/payments')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.headers['deprecation']).toBe('true');
      expect(res.headers['sunset']).toBe('2027-04-01');
    });
  });

  describe('Health and System Endpoints', () => {
    it('GET /health should not include Deprecation headers', async () => {
      const res = await request(app.getHttpServer())
        .get('/health')
        .expect(200);

      expect(res.headers['deprecation']).toBeUndefined();
    });

    it('GET /metrics should not include Deprecation headers', async () => {
      const res = await request(app.getHttpServer())
        .get('/metrics')
        .expect(200);

      expect(res.headers['deprecation']).toBeUndefined();
    });
  });
});
