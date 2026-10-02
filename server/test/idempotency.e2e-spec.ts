import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole, InvoiceStatus, PaymentMethod } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import * as bcrypt from 'bcrypt';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database';
import { WebhookSignatureService } from '../src/modules/webhooks/webhook-signature.service';

describe('Idempotency Middleware (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let signatureService: WebhookSignatureService;

  let adminId: string;
  let adminToken: string;
  let testTenantId: string;
  let testClientId: string;
  let testInvoiceId: string;
  let testEmployeeId: string;
  let testPayrollId: string;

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
    signatureService = app.get(WebhookSignatureService);

    const passwordHash = await bcrypt.hash('TestPassword123!', 10);

    const testTenant = await prisma.tenant.create({
      data: {
        name: 'Idempotency Test Tenant',
        slug: `idempotency-tenant-${Date.now()}`,
      },
    });
    testTenantId = testTenant.id;

    const admin = await prisma.user.create({
      data: {
        email: `idempotency-admin-${Date.now()}@test.local`,
        password: passwordHash,
        fullName: 'Idempotency Admin',
        role: UserRole.ADMIN,
        tenantId: testTenantId,
      },
    });
    adminId = admin.id;

    adminToken = jwtService.sign({
      sub: admin.id,
      email: admin.email,
      role: admin.role,
      tenantId: testTenantId,
    });

    const client = await prisma.client.create({
      data: {
        companyName: 'Idempotency Client Ltd',
        contactPerson: 'Alice Smith',
        email: `client-${Date.now()}@test.local`,
        tenantId: testTenantId,
      },
    });
    testClientId = client.id;

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-IDEM-${Date.now()}`,
        issueDate: new Date(),
        dueDate: new Date(Date.now() + 30 * 86400000),
        subtotal: 1000,
        tax: 180,
        total: 1180,
        balanceAmount: 1180,
        status: InvoiceStatus.ISSUED,
        clientId: testClientId,
        tenantId: testTenantId,
        createdById: adminId,
      },
    });
    testInvoiceId = invoice.id;

    const employeeUser = await prisma.user.create({
      data: {
        email: `employee-${Date.now()}@test.local`,
        password: passwordHash,
        fullName: 'Jane Employee',
        role: UserRole.EMPLOYEE,
        tenantId: testTenantId,
      },
    });

    const employee = await prisma.employee.create({
      data: {
        employeeCode: `EMP-IDEM-${Date.now()}`,
        userId: employeeUser.id,
        tenantId: testTenantId,
        designation: 'Engineer',
        salary: 50000,
      },
    });
    testEmployeeId = employee.id;

    const payroll = await prisma.payroll.create({
      data: {
        employeeId: testEmployeeId,
        month: 5,
        year: 2026,
        basicSalary: 50000,
        netSalary: 50000,
        status: 'PENDING',
        tenantId: testTenantId,
      },
    });
    testPayrollId = payroll.id;
  });

  afterAll(async () => {
    try {
      await prisma.idempotencyKey.deleteMany({ where: { tenantId: testTenantId } });
      await prisma.journalEntryLine.deleteMany();
      await prisma.journalEntry.deleteMany({ where: { tenantId: testTenantId } });
      await prisma.paymentAllocation.deleteMany();
      await prisma.payment.deleteMany({ where: { tenantId: testTenantId } });
      await prisma.invoiceItem.deleteMany({ where: { tenantId: testTenantId } });
      await prisma.invoice.deleteMany({ where: { tenantId: testTenantId } });
      await prisma.payroll.deleteMany({ where: { tenantId: testTenantId } });
      await prisma.employee.deleteMany({ where: { tenantId: testTenantId } });
      await prisma.client.deleteMany({ where: { tenantId: testTenantId } });
      await prisma.user.deleteMany({ where: { tenantId: testTenantId } });
      await prisma.tenant.deleteMany({ where: { id: testTenantId } });
    } catch (_) {}
    await app.close();
  });

  describe('POST /payments with Idempotency-Key', () => {
    it('should create payment and return cached response on replay without duplicate payment', async () => {
      const idempotencyKey = `pay-key-${Date.now()}`;
      const payload = {
        invoiceId: testInvoiceId,
        amount: '200',
        paymentDate: new Date().toISOString(),
        method: PaymentMethod.BANK_TRANSFER,
        referenceNo: 'REF-IDEM-001',
      };

      // First call
      const firstRes = await request(app.getHttpServer())
        .post('/payments')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload)
        .expect(201);

      expect(firstRes.body.data.id).toBeDefined();
      const paymentId = firstRes.body.data.id;

      // Second call with same key and payload
      const secondRes = await request(app.getHttpServer())
        .post('/payments')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload)
        .expect(201);

      expect(secondRes.headers['idempotent-replayed']).toBe('true');
      expect(secondRes.body.data.id).toBe(paymentId);

      // Verify DB: Only ONE payment exists with this reference
      const payments = await prisma.payment.findMany({
        where: { referenceNo: 'REF-IDEM-001', tenantId: testTenantId },
      });
      expect(payments.length).toBe(1);
    });

    it('should reject request when same key is used with different payload', async () => {
      const idempotencyKey = `pay-conflict-${Date.now()}`;
      const payload1 = {
        invoiceId: testInvoiceId,
        amount: '100',
        paymentDate: new Date().toISOString(),
        method: PaymentMethod.CASH,
      };
      const payload2 = {
        invoiceId: testInvoiceId,
        amount: '999',
        paymentDate: new Date().toISOString(),
        method: PaymentMethod.CASH,
      };

      await request(app.getHttpServer())
        .post('/payments')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload1)
        .expect(201);

      await request(app.getHttpServer())
        .post('/payments')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload2)
        .expect(409);
    });
  });

  describe('POST /gl/journal-entries with Idempotency-Key', () => {
    it('should prevent duplicate journal entries on replayed key', async () => {
      const idempotencyKey = `gl-key-${Date.now()}`;
      const payload = {
        description: 'Monthly Office Depreciation',
        reference: 'GL-REF-001',
        lines: [
          {
            accountCode: '6100',
            accountName: 'Depreciation Expense',
            debit: 500,
            credit: 0,
          },
          {
            accountCode: '1500',
            accountName: 'Accumulated Depreciation',
            debit: 0,
            credit: 500,
          },
        ],
      };

      // Call 1
      const res1 = await request(app.getHttpServer())
        .post('/gl/journal-entries')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload)
        .expect(201);

      const entryId = res1.body.data ? res1.body.data.id : res1.body.id;
      expect(entryId).toBeDefined();

      // Call 2 with same key
      const res2 = await request(app.getHttpServer())
        .post('/gl/journal-entries')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload)
        .expect(201);

      expect(res2.headers['idempotent-replayed']).toBe('true');
      const entryId2 = res2.body.data ? res2.body.data.id : res2.body.id;
      expect(entryId2).toBe(entryId);

      // Verify DB has only 1 journal entry with this reference
      const entries = await prisma.journalEntry.findMany({
        where: { reference: 'GL-REF-001', tenantId: testTenantId },
      });
      expect(entries.length).toBe(1);
    });
  });

  describe('POST /invoice/:id/void with Idempotency-Key', () => {
    it('should void invoice and replay response without error', async () => {
      const idempotencyKey = `void-key-${Date.now()}`;

      // First call
      const res1 = await request(app.getHttpServer())
        .post(`/invoice/${testInvoiceId}/void`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .expect(201);

      // Second call
      const res2 = await request(app.getHttpServer())
        .post(`/invoice/${testInvoiceId}/void`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .expect(201);

      expect(res2.headers['idempotent-replayed']).toBe('true');
    });
  });

  describe('POST /payroll/:id/approve with Idempotency-Key', () => {
    it('should approve payroll and replay response on duplicate call', async () => {
      const idempotencyKey = `payroll-key-${Date.now()}`;

      const res1 = await request(app.getHttpServer())
        .post(`/payroll/${testPayrollId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .expect(201);

      const res2 = await request(app.getHttpServer())
        .post(`/payroll/${testPayrollId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Idempotency-Key', idempotencyKey)
        .expect(201);

      expect(res2.headers['idempotent-replayed']).toBe('true');
    });
  });

  describe('POST /webhooks/payment-gateway with Idempotency-Key', () => {
    it('should handle webhook event and cache response', async () => {
      const idempotencyKey = `wh-key-${Date.now()}`;
      const payload = {
        tenantId: testTenantId,
        event: 'payment.succeeded',
        paymentId: 'pay_xyz_123',
        amount: 5000,
      };

      const res1 = await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .set('x-webhook-signature', signatureService.generateSignature(payload))
        .set('Idempotency-Key', idempotencyKey)
        .send(payload)
        .expect(200);

      const res2 = await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .set('x-webhook-signature', signatureService.generateSignature(payload))
        .set('Idempotency-Key', idempotencyKey)
        .send(payload)
        .expect(200);

      expect(res2.headers['idempotent-replayed']).toBe('true');
    });
  });

  describe('Expired Idempotency Key Handling', () => {
    it('should re-execute request when key is expired', async () => {
      const expiredKey = `expired-key-${Date.now()}`;

      // Insert an already expired key manually
      await prisma.idempotencyKey.create({
        data: {
          key: expiredKey,
          tenantId: testTenantId,
          userId: adminId,
          requestHash: 'dummy-expired-hash',
          responseStatus: 200,
          responseBody: { message: 'old-cached' },
          expiresAt: new Date(Date.now() - 10000), // Expired 10s ago
        },
      });

      const payload = {
        tenantId: testTenantId,
        event: 'payment.succeeded',
        paymentId: 'pay_fresh_999',
        amount: 1000,
      };

      // When called with expired key, it should re-execute fresh
      const res = await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .set('x-webhook-signature', signatureService.generateSignature(payload))
        .set('Idempotency-Key', expiredKey)
        .send(payload)
        .expect(200);

      // Fresh execution should NOT have old-cached response
      expect(res.headers['idempotent-replayed']).toBeUndefined();
      expect(res.body.data ? res.body.data.received : res.body.received).toBe(true);
    });
  });
});
