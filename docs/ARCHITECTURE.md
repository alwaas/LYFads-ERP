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

### Layer 3: Per-Tenant Rate Limiting (Priority: P1) - COMPLETED
- **Infrastructure**:
  - `docker-compose.yml` configured with production Redis 7 (`lyfads-redis`, alpine, persistence volume `redis_data`, healthchecks).
  - Backend configured with `REDIS_URL` / `REDIS_HOST` / `REDIS_PORT`.
- **Token Bucket Algorithm**:
  - `RateLimitService`: Implements continuous token bucket algorithm per `tenantId` with atomic Redis Lua script evaluation and graceful in-memory fallback.
  - Plan-based quotas based on active subscriptions:
    - `STARTER`: 100 req/min
    - `BUSINESS`: 1000 req/min
    - `ENTERPRISE`: 5000 req/min
    - Unauthenticated / Free fallback: 100 req/min
  - Dynamic limit overrides (`setLimitOverride`) and bucket reset (`resetBucket`) support.
- **Middleware & Response Headers**:
  - `RateLimitMiddleware`: Globally registered across all HTTP endpoints via `AppModule`.
  - Contextual tenant extraction: checks `req.user.tenantId`, `x-tenant-id` header, Bearer JWT payload, or client IP.
  - Bypass paths: `/health`, `/metrics`, `/favicon.ico`, `/uploads/`.
  - Standard response headers on all responses:
    - `X-RateLimit-Limit`: Maximum tokens for tenant plan.
    - `X-RateLimit-Remaining`: Tokens currently remaining in tenant bucket.
  - Soft Limit Warning:
    - When tenant usage reaches >= 80% (remaining <= 20%), attaches `X-RateLimit-Warning: approaching-limit`.
  - Exhaustion Handling:
    - Returns `429 Too Many Requests` with `Retry-After: <seconds>` header and descriptive JSON payload.
- **Validation**:
  - Full E2E suite `server/test/rate-limiting.e2e-spec.ts` passing (7/7 tests).
  - 100% test pass rate across all 14 test suites (221/221 tests).
  - Clean server and client production builds.

---

### Layer 4: Backup & Disaster Recovery Pipeline (Priority: P1) - COMPLETED
- **Hourly Logical Exports**:
  - `TenantBackupService`: Queries all tenant-isolated models (Users, Clients, Vendors, Products, Projects, Tasks, Invoices, Payments, Purchase Orders, Sales Orders, Expenses, Inventory, GL Journal Entries, Subscriptions).
  - Serializes and compresses into checksummed `.json.gz` archives with metadata manifest.
  - Multi-destination support: local failover directory (`backups/tenants/{tenantId}/`) and cloud storage (`s3://lyfads-backups/tenants/{tenantId}/`).
  - Automated 30-day retention pruning via `applyRetention()`.
  - `TenantExportJob`: Runs hourly via `@Cron(CronExpression.EVERY_HOUR)` to systematically back up all active tenants.
- **Daily Base Backup**:
  - `scripts/daily-base-backup.sh` (Linux/Docker) and `scripts/daily-base-backup.ts` (cross-platform).
  - Produces full compressed physical dumps (`pg_dump`) or full multi-tenant logical base archives with 30-day retention management.
- **Per-Tenant Restore CLI & Service**:
  - `npm run restore-tenant -- --tenantId=X [--timestamp=...] [--file=...]`: Production-grade recovery tool.
  - Safe transactional restore: cleans existing tenant records in reverse-dependency order, re-inserts data in proper parent-first topological order, and verifies data integrity.
  - Strict tenant isolation: restores single tenant without mutating or dropping records of other tenants.
- **Disaster Recovery Runbook**:
  - Documented at `docs/DR_RUNBOOK.md` detailing RTO (<2h) and RPO (<15m) targets, PITR WAL archive setup, and step-by-step procedures for single-tenant recovery and full-cluster reconstruction.
- **Validation**:
  - Full E2E suite `server/test/backup-dr.e2e-spec.ts` passing (4/4 tests).
  - 100% test pass rate across all 15 test suites (225/225 tests).
  - Clean server and client production builds.

---

