# LYFADS ERP - Architecture & Production Hardening Documentation

## System Overview
LYFADS is an enterprise-grade multi-tenant Software-as-a-Service (SaaS) ERP platform built with:
- **Backend**: NestJS (TypeScript), Prisma ORM, PostgreSQL (Neon / Dockerized PG), JWT Authentication with multi-tenant context.
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, TanStack React Query, Lucide Icons.
- **Data Isolation**: TenantId-based multi-tenant row-level isolation across all entities.

---

## Hardening Roadmap Implementation Status

### Layer 1: Idempotency Middleware (Priority: P0) - COMPLETED
- **Database Model**: `IdempotencyKey` table added with composite unique index `(key, tenantId)`.
  - Fields: `id`, `tenantId`, `userId`, `key`, `requestHash`, `responseStatus`, `responseBody`, `createdAt`, `expiresAt`.
  - Configurable TTLs: 24h for payment mutations, 7d for other financial mutations.
- **Idempotency Service & Guard**:
  - `IdempotencyService`: Implements atomic key reservation (`claimKey`), SHA-256 request payload hashing (`generateRequestHash`), TTL resolution, and response persistence (`saveResponse`).
  - `IdempotencyGuard`: Intercepts mutating requests (POST, PATCH, DELETE), inspects `Idempotency-Key` or `x-idempotency-key` header, validates against prior executions:
    - Cached Response: Returns stored status & response body with `X-Cache-Lookup: HIT` and `Idempotent-Replayed: true`.
    - In-Flight Request: Returns `409 Conflict` to prevent duplicate concurrent processing.
    - Payload Mismatch: Returns `409 Conflict` if key is reused with differing payloads.
    - Expired Key: Automatically purges stale record and re-executes cleanly.
    - Outgoing Hook: Awaits response caching to database prior to flushing HTTP stream to prevent client race conditions.
- **Applied Endpoints**:
  - `POST /payments`
  - `POST /invoice/:id/void`
  - `POST /payroll/:id/approve`
  - `POST /gl/journal-entries`
  - `POST /webhooks/payment-gateway`
- **Validation**:
  - Full E2E suite `server/test/idempotency.e2e-spec.ts` passing (7/7 tests).
  - 100% test pass rate across all 12 test suites (208/208 tests).
  - Clean server and client production builds.

---

### Layer 2: Webhook Security Hardening (Priority: P0) - COMPLETED
- **Database Schema**:
  - `ProcessedWebhookEvent`: Deduplication tracking with `(eventId, tenantId)` unique constraint, recording payload summary and processing timestamp.
  - `FailedWebhook`: Dead-letter queue (DLQ) tracking failed incoming webhooks, recording `payload`, `failureReason`, `retryCount`, and lifecycle status (`PENDING`, `RETRIED`, `MAX_RETRIES_EXCEEDED`, `RESOLVED`).
  - `Subscription`: Persistent tenant subscription tracking with tier (`FREE`, `STARTER`, `BUSINESS`, `ENTERPRISE`), status, billing cycles, and payment gateway references.
- **Webhook Signature Verification**:
  - `WebhookSignatureService`: Validates HMAC-SHA256 signatures with constant-time equality checks (`crypto.timingSafeEqual`) against `WEBHOOK_SECRET` / `PAYMENT_GATEWAY_WEBHOOK_SECRET`. Missing or mismatched signatures return `401 Unauthorized`.
- **Event Deduplication & Idempotent Subscription Lifecycle**:
  - `WebhooksService`: Checks `ProcessedWebhookEvent` before applying state mutations.
  - Idempotent upsert of subscriptions on `subscriptionId` with entitlement recalculations (`maxUsers`, `maxStorage`) on tier / status adjustments.
- **Dead-Letter Queue & Retries**:
  - Failed webhooks are persisted to DLQ. Admin retry endpoint `POST /webhooks/failed/:id/retry` allows re-processing up to 3 times before setting `MAX_RETRIES_EXCEEDED` and issuing platform alerts.
- **Endpoints**:
  - `POST /webhooks/payment-gateway`: Signature-verified, idempotent, DLQ-protected webhook ingestion.
  - `GET /webhooks/failed`: DLQ inspection for tenant/platform admins.
  - `POST /webhooks/failed/:id/retry`: DLQ manual / automated retry execution.
- **Validation**:
  - Full E2E suite `server/test/webhook-security.e2e-spec.ts` passing (6/6 tests).
  - 100% test pass rate across all 13 test suites (214/214 tests).
  - Clean server and client production builds.

---

