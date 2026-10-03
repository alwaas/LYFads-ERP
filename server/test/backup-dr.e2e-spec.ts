import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database';
import { TenantBackupService } from '../src/modules/backup/tenant-backup.service';

describe('Backup & Disaster Recovery Pipeline (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let backupService: TenantBackupService;

  let tenantAId: string;
  let tenantBId: string;
  let clientAId: string;
  let clientBId: string;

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
    backupService = app.get(TenantBackupService);

    // Create Tenant A
    const tenantA = await prisma.tenant.create({
      data: {
        name: 'DR Test Tenant A',
        slug: `dr-tenant-a-${Date.now()}`,
      },
    });
    tenantAId = tenantA.id;

    // Create Tenant B
    const tenantB = await prisma.tenant.create({
      data: {
        name: 'DR Test Tenant B',
        slug: `dr-tenant-b-${Date.now()}`,
      },
    });
    tenantBId = tenantB.id;

    // Populate data for Tenant A
    const clientA = await prisma.client.create({
      data: {
        companyName: 'Tenant A Client Corp',
        contactPerson: 'Alice Consultant',
        email: `client-a-${Date.now()}@example.com`,
        phone: '111222333',
        address: '100 Main St',
        tenantId: tenantAId,
      },
    });
    clientAId = clientA.id;

    const invoiceA = await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-A-${Date.now()}`,
        clientId: clientAId,
        issueDate: new Date(),
        dueDate: new Date(Date.now() + 7 * 24 * 3600 * 1000),
        status: 'ISSUED',
        subtotal: 1000,
        tax: 180,
        discount: 0,
        total: 1180,
        paidAmount: 0,
        balanceAmount: 1180,
        tenantId: tenantAId,
        items: {
          create: [
            {
              description: 'Enterprise ERP Consulting',
              quantity: 10,
              unitPrice: 100,
              lineTotal: 1000,
              tenantId: tenantAId,
            },
          ],
        },
      },
    });

    await prisma.payment.create({
      data: {
        amount: 500,
        paymentDate: new Date(),
        method: 'BANK_TRANSFER',
        status: 'ACTIVE',
        clientId: clientAId,
        invoiceId: invoiceA.id,
        tenantId: tenantAId,
      },
    });

    // Populate data for Tenant B
    const clientB = await prisma.client.create({
      data: {
        companyName: 'Tenant B Isolated Corp',
        contactPerson: 'Bob Isolated',
        email: `client-b-${Date.now()}@example.com`,
        phone: '999888777',
        address: '200 Oak St',
        tenantId: tenantBId,
      },
    });
    clientBId = clientB.id;

    await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-B-${Date.now()}`,
        clientId: clientBId,
        issueDate: new Date(),
        dueDate: new Date(Date.now() + 7 * 24 * 3600 * 1000),
        status: 'PAID',
        subtotal: 2000,
        tax: 360,
        discount: 0,
        total: 2360,
        paidAmount: 2360,
        balanceAmount: 0,
        tenantId: tenantBId,
      },
    });
  });

  afterAll(async () => {
    try {
      // Clean up database
      await prisma.payment.deleteMany({ where: { tenantId: { in: [tenantAId, tenantBId] } } });
      await prisma.invoiceItem.deleteMany({
        where: { invoice: { tenantId: { in: [tenantAId, tenantBId] } } },
      });
      await prisma.invoice.deleteMany({ where: { tenantId: { in: [tenantAId, tenantBId] } } });
      await prisma.client.deleteMany({ where: { tenantId: { in: [tenantAId, tenantBId] } } });
      await prisma.tenant.deleteMany({ where: { id: { in: [tenantAId, tenantBId] } } });

      // Clean test backup files
      const dirA = backupService.getBackupDirectory(tenantAId);
      const dirB = backupService.getBackupDirectory(tenantBId);
      if (fs.existsSync(dirA)) fs.rmSync(dirA, { recursive: true, force: true });
      if (fs.existsSync(dirB)) fs.rmSync(dirB, { recursive: true, force: true });
    } catch (_) {}
    await app.close();
  });

  describe('4.1 Hourly Logical Exports', () => {
    it('should generate a valid compressed gzipped backup for a tenant', async () => {
      const result = await backupService.exportTenant(tenantAId);

      expect(result.tenantId).toBe(tenantAId);
      expect(result.recordCount).toBeGreaterThan(0);
      expect(result.sizeBytes).toBeGreaterThan(0);
      expect(fs.existsSync(result.filePath)).toBe(true);

      // Verify backup contents
      const gzBuffer = fs.readFileSync(result.filePath);
      const jsonBuffer = zlib.gunzipSync(gzBuffer);
      const manifest = JSON.parse(jsonBuffer.toString('utf-8'));

      expect(manifest.version).toBe('1.0.0');
      expect(manifest.tenantId).toBe(tenantAId);
      expect(manifest.tables.clients.length).toBe(1);
      expect(manifest.tables.invoices.length).toBe(1);
      expect(manifest.tables.payments.length).toBe(1);
      expect(manifest.tables.invoiceItems.length).toBe(1);
    });

    it('should export all tenants successfully in bulk', async () => {
      const results = await backupService.exportAllTenants();
      expect(results.length).toBeGreaterThanOrEqual(2);

      const exportedTenantIds = results.map((r) => r.tenantId);
      expect(exportedTenantIds).toContain(tenantAId);
      expect(exportedTenantIds).toContain(tenantBId);
    });
  });

  describe('4.2 Retention Policy Management', () => {
    it('should prune backups older than retention window and preserve fresh ones', async () => {
      const dir = backupService.getBackupDirectory(tenantAId);
      fs.mkdirSync(dir, { recursive: true });

      // Create dummy expired file (modified 35 days ago)
      const oldFile = path.join(dir, 'expired-backup.json.gz');
      fs.writeFileSync(oldFile, Buffer.from('test'));
      const oldTime = Date.now() - 35 * 24 * 60 * 60 * 1000;
      fs.utimesSync(oldFile, new Date(oldTime), new Date(oldTime));

      // Create dummy recent file (modified now)
      const freshFile = path.join(dir, 'fresh-backup.json.gz');
      fs.writeFileSync(freshFile, Buffer.from('test'));

      const pruned = backupService.applyRetention(tenantAId, 30);
      expect(pruned).toBeGreaterThanOrEqual(1);

      expect(fs.existsSync(oldFile)).toBe(false);
      expect(fs.existsSync(freshFile)).toBe(true);

      fs.unlinkSync(freshFile);
    });
  });

  describe('4.3 Per-Tenant Restore & Data Integrity', () => {
    it('should restore tenant data accurately after accidental deletion while preserving other tenants', async () => {
      // 1. Take a fresh backup snapshot of Tenant A
      const backup = await backupService.exportTenant(tenantAId);

      // Verify initial state
      const initialClients = await prisma.client.count({ where: { tenantId: tenantAId } });
      const initialInvoices = await prisma.invoice.count({ where: { tenantId: tenantAId } });
      const initialPayments = await prisma.payment.count({ where: { tenantId: tenantAId } });

      expect(initialClients).toBe(1);
      expect(initialInvoices).toBe(1);
      expect(initialPayments).toBe(1);

      // Verify Tenant B has 1 invoice before restore
      const tenantBInvoicesBefore = await prisma.invoice.count({ where: { tenantId: tenantBId } });
      expect(tenantBInvoicesBefore).toBe(1);

      // 2. Simulate catastrophic accidental data deletion for Tenant A
      await prisma.payment.deleteMany({ where: { tenantId: tenantAId } });
      await prisma.invoiceItem.deleteMany({
        where: { invoice: { tenantId: tenantAId } },
      });
      await prisma.invoice.deleteMany({ where: { tenantId: tenantAId } });
      await prisma.client.deleteMany({ where: { tenantId: tenantAId } });

      // Verify Tenant A data is gone
      const deletedInvoices = await prisma.invoice.count({ where: { tenantId: tenantAId } });
      expect(deletedInvoices).toBe(0);

      // 3. Execute tenant restore
      const restoreResult = await backupService.restoreTenant(tenantAId, backup.filePath);

      expect(restoreResult.success).toBe(true);
      expect(restoreResult.tenantId).toBe(tenantAId);
      expect(restoreResult.restoredRecordCount).toBe(backup.recordCount);

      // 4. Verify Tenant A data is 100% recovered
      const restoredClients = await prisma.client.findMany({ where: { tenantId: tenantAId } });
      const restoredInvoices = await prisma.invoice.findMany({
        where: { tenantId: tenantAId },
        include: { items: true },
      });
      const restoredPayments = await prisma.payment.findMany({ where: { tenantId: tenantAId } });

      expect(restoredClients.length).toBe(1);
      expect(restoredClients[0].companyName).toBe('Tenant A Client Corp');

      expect(restoredInvoices.length).toBe(1);
      expect(Number(restoredInvoices[0].total)).toBe(1180);
      expect(restoredInvoices[0].items.length).toBe(1);
      expect(restoredInvoices[0].items[0].description).toBe('Enterprise ERP Consulting');

      expect(restoredPayments.length).toBe(1);
      expect(Number(restoredPayments[0].amount)).toBe(500);

      // 5. Verify Tenant B was NOT affected (strict isolation during restore)
      const tenantBInvoicesAfter = await prisma.invoice.count({ where: { tenantId: tenantBId } });
      expect(tenantBInvoicesAfter).toBe(1);
    });
  });
});
