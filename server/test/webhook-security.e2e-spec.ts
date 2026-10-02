import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { SubscriptionTier, SubscriptionStatus, FailedWebhookStatus } from '@prisma/client';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database';
import { WebhookSignatureService } from '../src/modules/webhooks/webhook-signature.service';

describe('Webhook Security Hardening (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let signatureService: WebhookSignatureService;
  let testTenantId: string;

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
    signatureService = app.get(WebhookSignatureService);

    const tenant = await prisma.tenant.create({
      data: {
        name: 'Webhook Security Test Tenant',
        slug: `wh-tenant-${Date.now()}`,
        maxUsers: 10,
        maxStorage: 1024,
      },
    });
    testTenantId = tenant.id;
  });

  afterAll(async () => {
    try {
      await prisma.failedWebhook.deleteMany();
      await prisma.processedWebhookEvent.deleteMany();
      await prisma.subscription.deleteMany({ where: { tenantId: testTenantId } });
      await prisma.tenant.deleteMany({ where: { id: testTenantId } });
    } catch (_) {}
    await app.close();
  });

  describe('2.1 Webhook Signature Verification', () => {
    it('should reject webhook requests with missing signature (401)', async () => {
      const payload = {
        event: 'payment.succeeded',
        id: `evt_sig_missing_${Date.now()}`,
        tenantId: testTenantId,
      };

      await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .send(payload)
        .expect(401);
    });

    it('should reject webhook requests with invalid/tampered signature (401)', async () => {
      const payload = {
        event: 'payment.succeeded',
        id: `evt_sig_invalid_${Date.now()}`,
        tenantId: testTenantId,
      };

      await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .set('x-webhook-signature', 'invalid_hex_signature_deadbeef1234567890abcdef')
        .send(payload)
        .expect(401);
    });

    it('should accept webhook requests with valid HMAC-SHA256 signature (200)', async () => {
      const payload = {
        event: 'payment.succeeded',
        id: `evt_sig_valid_${Date.now()}`,
        tenantId: testTenantId,
      };
      const signature = signatureService.generateSignature(payload);

      const res = await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .set('x-webhook-signature', signature)
        .send(payload)
        .expect(200);

      const data = res.body.data || res.body;
      expect(data.received).toBe(true);
    });
  });

  describe('2.2 Event Deduplication', () => {
    it('should ignore duplicate webhook events with same eventId', async () => {
      const eventId = `evt_dedup_${Date.now()}`;
      const payload = {
        id: eventId,
        event: 'charge.succeeded',
        tenantId: testTenantId,
        amount: 2500,
      };
      const signature = signatureService.generateSignature(payload);

      // First delivery
      const res1 = await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .set('x-webhook-signature', signature)
        .send(payload)
        .expect(200);

      const data1 = res1.body.data || res1.body;
      expect(data1.received).toBe(true);
      expect(data1.deduplicated).toBe(false);

      // Replay delivery with same eventId
      const res2 = await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .set('x-webhook-signature', signature)
        .send(payload)
        .expect(200);

      const data2 = res2.body.data || res2.body;
      expect(data2.received).toBe(true);
      expect(data2.deduplicated).toBe(true);

      // Verify DB: exactly 1 record in processed_webhook_events
      const events = await prisma.processedWebhookEvent.findMany({
        where: { eventId },
      });
      expect(events.length).toBe(1);
    });
  });

  describe('2.3 Idempotent Subscription Updates & Entitlements', () => {
    it('should idempotently upsert subscription and recalculate tenant limits', async () => {
      const subId = `sub_${Date.now()}`;
      const payload = {
        id: `evt_sub_${Date.now()}`,
        event: 'customer.subscription.updated',
        data: {
          subscriptionId: subId,
          tenantId: testTenantId,
          tier: 'BUSINESS',
          status: 'ACTIVE',
          currentPeriodEnd: new Date(Date.now() + 30 * 86400000).toISOString(),
        },
      };
      const signature = signatureService.generateSignature(payload);

      // First delivery
      await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .set('x-webhook-signature', signature)
        .send(payload)
        .expect(200);

      // Verify subscription created
      const sub = await prisma.subscription.findUnique({
        where: { subscriptionId: subId },
      });
      expect(sub).not.toBeNull();
      expect(sub?.tier).toBe(SubscriptionTier.BUSINESS);
      expect(sub?.status).toBe(SubscriptionStatus.ACTIVE);

      // Verify tenant entitlements updated to Business (50 users, 10240 MB)
      let tenant = await prisma.tenant.findUnique({
        where: { id: testTenantId },
      });
      expect(tenant?.maxUsers).toBe(50);
      expect(tenant?.maxStorage).toBe(10240);

      // Replay same subscription update with different eventId
      const replayPayload = {
        ...payload,
        id: `evt_sub_replay_${Date.now()}`,
      };
      const replaySignature = signatureService.generateSignature(replayPayload);

      await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .set('x-webhook-signature', replaySignature)
        .send(replayPayload)
        .expect(200);

      // Verify no duplicate subscriptions created
      const subs = await prisma.subscription.findMany({
        where: { tenantId: testTenantId },
      });
      expect(subs.length).toBe(1);

      // Upgrade to ENTERPRISE
      const upgradePayload = {
        id: `evt_sub_upgrade_${Date.now()}`,
        event: 'customer.subscription.updated',
        data: {
          subscriptionId: subId,
          tenantId: testTenantId,
          tier: 'ENTERPRISE',
          status: 'ACTIVE',
        },
      };
      const upgradeSignature = signatureService.generateSignature(upgradePayload);

      await request(app.getHttpServer())
        .post('/webhooks/payment-gateway')
        .set('x-webhook-signature', upgradeSignature)
        .send(upgradePayload)
        .expect(200);

      tenant = await prisma.tenant.findUnique({
        where: { id: testTenantId },
      });
      expect(tenant?.maxUsers).toBe(500);
      expect(tenant?.maxStorage).toBe(102400);
    });
  });

  describe('2.4 Dead-Letter Queue & Retries', () => {
    it('should record failed webhooks and allow retry up to 3 times before alerting', async () => {
      // Create a failed webhook in DLQ
      const failed = await prisma.failedWebhook.create({
        data: {
          eventId: `evt_failed_${Date.now()}`,
          eventType: 'customer.subscription.updated',
          payload: {
            subscriptionId: `sub_fail_${Date.now()}`,
            tenantId: testTenantId,
            tier: 'STARTER',
            status: 'ACTIVE',
          },
          error: 'Connection timeout during processing',
          status: FailedWebhookStatus.FAILED,
          retryCount: 0,
        },
      });

      // Query failed webhooks endpoint
      const listRes = await request(app.getHttpServer())
        .get('/webhooks/failed')
        .expect(200);

      const items = Array.isArray(listRes.body.data) ? listRes.body.data : listRes.body;
      expect(items.some((i: any) => i.id === failed.id)).toBe(true);

      // Retry 1: succeeds and updates to RESOLVED
      const retryRes = await request(app.getHttpServer())
        .post(`/webhooks/failed/${failed.id}/retry`)
        .expect(201);

      const retryData = retryRes.body.data || retryRes.body;
      expect(retryData.success).toBe(true);

      const resolvedRecord = await prisma.failedWebhook.findUnique({
        where: { id: failed.id },
      });
      expect(resolvedRecord?.status).toBe(FailedWebhookStatus.RESOLVED);

      // Create a persistently failing webhook with retryCount = 3
      const maxRetried = await prisma.failedWebhook.create({
        data: {
          eventId: `evt_max_retried_${Date.now()}`,
          eventType: 'customer.subscription.updated',
          payload: {},
          error: 'Invalid schema',
          status: FailedWebhookStatus.FAILED,
          retryCount: 3, // Already reached 3 retries
        },
      });

      // Retrying when retryCount >= 3 should return 400 Bad Request
      await request(app.getHttpServer())
        .post(`/webhooks/failed/${maxRetried.id}/retry`)
        .expect(400);
    });
  });
});
