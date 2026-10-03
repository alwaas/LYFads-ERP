import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { JwtService } from '@nestjs/jwt';
import AdmZip from 'adm-zip';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database';
import { DataExportService } from '../src/modules/data-export/data-export.service';

describe('Data Export Service (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let exportService: DataExportService;

  let tenantAId: string;
  let userAId: string;
  let tokenTenantA: string;

  let tenantBId: string;
  let userBId: string;
  let tokenTenantB: string;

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
    exportService = app.get(DataExportService);

    const secret =
      process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production';

    // Tenant A
    const tenantA = await prisma.tenant.create({
      data: {
        name: 'Export Test Tenant A',
        slug: `export-tenant-a-${Date.now()}`,
      },
    });
    tenantAId = tenantA.id;

    const userA = await prisma.user.create({
      data: {
        fullName: 'Export Admin A',
        email: `export-admin-a-${Date.now()}@example.com`,
        password: 'password123',
        role: 'ADMIN',
        tenantId: tenantAId,
      },
    });
    userAId = userA.id;

    tokenTenantA = jwtService.sign(
      { sub: userAId, email: userA.email, role: 'ADMIN', tenantId: tenantAId },
      { secret },
    );

    // Tenant B
    const tenantB = await prisma.tenant.create({
      data: {
        name: 'Export Test Tenant B',
        slug: `export-tenant-b-${Date.now()}`,
      },
    });
    tenantBId = tenantB.id;

    const userB = await prisma.user.create({
      data: {
        fullName: 'Export Admin B',
        email: `export-admin-b-${Date.now()}@example.com`,
        password: 'password123',
        role: 'ADMIN',
        tenantId: tenantBId,
      },
    });
    userBId = userB.id;

    tokenTenantB = jwtService.sign(
      { sub: userBId, email: userB.email, role: 'ADMIN', tenantId: tenantBId },
      { secret },
    );

    // Seed some test data for Tenant A
    await prisma.client.create({
      data: {
        companyName: 'Acme Corporation',
        contactPerson: 'John Acme',
        email: `acme-${Date.now()}@test.com`,
        tenantId: tenantAId,
      },
    });

    await prisma.product.create({
      data: {
        name: 'Enterprise Cloud License',
        sku: `SKU-EXP-${Date.now()}`,
        sellingPrice: 199.99,
        tenantId: tenantAId,
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'EXPORT_TEST_INITIATED',
        module: 'DATA_EXPORT',
        description: 'Test activity log for data export',
        tenantId: tenantAId,
        userId: userAId,
      },
    });
  });

  afterAll(async () => {
    try {
      await prisma.exportJob.deleteMany({
        where: { tenantId: { in: [tenantAId, tenantBId] } },
      });
      await prisma.activityLog.deleteMany({
        where: { tenantId: { in: [tenantAId, tenantBId] } },
      });
      await prisma.product.deleteMany({
        where: { tenantId: { in: [tenantAId, tenantBId] } },
      });
      await prisma.client.deleteMany({
        where: { tenantId: { in: [tenantAId, tenantBId] } },
      });
      await prisma.user.deleteMany({
        where: { tenantId: { in: [tenantAId, tenantBId] } },
      });
      await prisma.tenant.deleteMany({
        where: { id: { in: [tenantAId, tenantBId] } },
      });
    } catch {}

    await app.close();
  });

  let createdJobId: string;

  it('1. POST /tenants/:id/export should create an export job', async () => {
    const res = await request(app.getHttpServer())
      .post(`/tenants/${tenantAId}/export?sync=true`)
      .set('Authorization', `Bearer ${tokenTenantA}`)
      .expect(201);

    const data = res.body.data || res.body;
    expect(data).toBeDefined();
    expect(data.jobId).toBeDefined();
    expect(data.tenantId).toBe(tenantAId);
    expect(data.status).toBe('COMPLETED');
    expect(data.s3Url).toContain(`s3://lyfads-exports/${tenantAId}/`);

    createdJobId = data.jobId;
  });

  it('2. GET /exports/:jobId/status should return progress and metadata', async () => {
    const res = await request(app.getHttpServer())
      .get(`/exports/${createdJobId}/status`)
      .set('Authorization', `Bearer ${tokenTenantA}`)
      .expect(200);

    const data = res.body.data || res.body;
    expect(data.jobId).toBe(createdJobId);
    expect(data.status).toBe('COMPLETED');
    expect(data.progressPercentage).toBe(100);
    expect(data.s3Url).toBeDefined();
    expect(data.fileSizeBytes).toBeGreaterThan(0);
    expect(data.entityCounts).toBeDefined();
    expect(data.entityCounts.users).toBeGreaterThanOrEqual(1);
    expect(data.entityCounts.clients).toBeGreaterThanOrEqual(1);
    expect(data.entityCounts.products).toBeGreaterThanOrEqual(1);
  });

  it('3. GET /exports/:jobId/download should return presigned download URL', async () => {
    const res = await request(app.getHttpServer())
      .get(`/exports/${createdJobId}/download`)
      .set('Authorization', `Bearer ${tokenTenantA}`)
      .expect(200);

    const data = res.body.data || res.body;
    expect(data.jobId).toBe(createdJobId);
    expect(data.downloadUrl).toBeDefined();
    expect(data.downloadUrl).toContain(`/exports/${createdJobId}/file?token=`);
    expect(data.s3Url).toContain(
      `s3://lyfads-exports/${tenantAId}/${createdJobId}.zip`,
    );
    expect(data.expiresIn).toBe(3600);
  });

  it('4. GET /exports/:jobId/download?direct=true should stream valid ZIP archive', async () => {
    const res = await request(app.getHttpServer())
      .get(`/exports/${createdJobId}/download?direct=true`)
      .set('Authorization', `Bearer ${tokenTenantA}`)
      .responseType('blob')
      .expect(200);

    expect(res.headers['content-type']).toContain('application/zip');
    expect(res.body).toBeDefined();

    // Verify ZIP archive integrity using AdmZip
    const zip = new AdmZip(res.body);
    const zipEntries = zip.getEntries().map((entry) => entry.entryName);

    expect(zipEntries).toContain('entities.json');
    expect(zipEntries).toContain('audit.json');
    expect(zipEntries).toContain('metadata.json');

    // Validate entities.json content
    const entitiesEntry = zip.getEntry('entities.json');
    expect(entitiesEntry).toBeDefined();
    const entities = JSON.parse(entitiesEntry!.getData().toString('utf8'));
    expect(Array.isArray(entities.users)).toBe(true);
    expect(Array.isArray(entities.clients)).toBe(true);
    expect(entities.clients.length).toBeGreaterThanOrEqual(1);
    expect(entities.clients[0].companyName).toBe('Acme Corporation');

    // Sensitive data verification: user passwords must be redacted
    expect(entities.users[0].password).toBe('[REDACTED]');

    // Validate audit.json content
    const auditEntry = zip.getEntry('audit.json');
    expect(auditEntry).toBeDefined();
    const auditLogs = JSON.parse(auditEntry!.getData().toString('utf8'));
    expect(Array.isArray(auditLogs)).toBe(true);
    expect(auditLogs.length).toBeGreaterThanOrEqual(1);

    // Validate metadata.json content
    const metadataEntry = zip.getEntry('metadata.json');
    expect(metadataEntry).toBeDefined();
    const metadata = JSON.parse(metadataEntry!.getData().toString('utf8'));
    expect(metadata.schemaVersion).toBe('1.0.0');
    expect(metadata.tenantId).toBe(tenantAId);
    expect(metadata.jobId).toBe(createdJobId);
    expect(metadata.recordCount).toBeGreaterThan(0);
    expect(metadata.entityCounts).toBeDefined();
  });

  it('5. GET /exports/:jobId/file with signed token should download ZIP archive', async () => {
    // Generate valid signed download token
    const token = exportService.generateDownloadToken(
      createdJobId,
      tenantAId,
      3600,
    );

    const res = await request(app.getHttpServer())
      .get(`/exports/${createdJobId}/file?token=${token}`)
      .responseType('blob')
      .expect(200);

    expect(res.headers['content-type']).toContain('application/zip');
    const zip = new AdmZip(res.body);
    expect(zip.getEntries().length).toBe(3);
  });

  it('6. Tenant Isolation: Tenant B cannot trigger export for Tenant A', async () => {
    await request(app.getHttpServer())
      .post(`/tenants/${tenantAId}/export`)
      .set('Authorization', `Bearer ${tokenTenantB}`)
      .expect(403);
  });

  it('7. Tenant Isolation: Tenant B cannot view status of Tenant A export', async () => {
    await request(app.getHttpServer())
      .get(`/exports/${createdJobId}/status`)
      .set('Authorization', `Bearer ${tokenTenantB}`)
      .expect(403);
  });

  it('8. Tenant Isolation: Tenant B cannot download Tenant A export archive', async () => {
    await request(app.getHttpServer())
      .get(`/exports/${createdJobId}/download?direct=true`)
      .set('Authorization', `Bearer ${tokenTenantB}`)
      .expect(403);
  });

  it('9. Error Handling: Requesting status of non-existent job returns 404', async () => {
    await request(app.getHttpServer())
      .get('/exports/non-existent-job-id-9999/status')
      .set('Authorization', `Bearer ${tokenTenantA}`)
      .expect(404);
  });

  it('10. Error Handling: Download pending/incomplete job returns 400', async () => {
    // Manually create a pending job
    const pendingJob = await prisma.exportJob.create({
      data: {
        tenantId: tenantAId,
        status: 'PENDING',
        progressPercentage: 0,
      },
    });

    try {
      await request(app.getHttpServer())
        .get(`/exports/${pendingJob.id}/download`)
        .set('Authorization', `Bearer ${tokenTenantA}`)
        .expect(400);
    } finally {
      await prisma.exportJob.delete({ where: { id: pendingJob.id } });
    }
  });
});
