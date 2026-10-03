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
### Layer 5: Fixed Assets Module (Priority: P2) - COMPLETED
- **Database Schema**:
  - `FixedAsset`: `id`, `tenantId`, `assetCode`, `name`, `acquisitionDate`, `cost`, `depreciationMethod` (`SLM` | `WDV`), `usefulLifeMonths`, `accumulatedDepreciation`, `bookValue`, `status` (`ACTIVE` | `DISPOSED`), `glAccountId`, `notes`.
  - `DepreciationSchedule`: `id`, `assetId`, `month` (`YYYY-MM`), `depreciationAmount`, `accumulatedDepreciation`, `postedToGL`, `glEntryId`. Unique constraint on `(assetId, month)`.
  - `AssetDisposal`: `id`, `assetId` (unique), `disposalDate`, `salePrice`, `bookValue`, `gainLoss`, `glEntryId`, `notes`.
- **Fixed Assets Service & Lifecycle**:
  - `createAsset`: Initializes asset with `status: ACTIVE`, `bookValue = cost`, `accumulatedDepreciation = 0`.
  - `runDepreciationForMonth`: Idempotent monthly depreciation run for active assets.
    - Calculates monthly depreciation: SLM (`cost / usefulLifeMonths`), WDV (`bookValue * monthlyRate`). Caps depreciation so bookValue never drops below zero.
    - Creates `DepreciationSchedule` entry.
    - Posts balanced double-entry GL journal entry: Debit `6010` (Depreciation Expense), Credit `1590` (Accumulated Depreciation).
  - `disposeAsset`: Disposes fixed asset, records sale price, calculates gain/loss (`salePrice - bookValue`), posts balanced GL entry (Debit Cash/Bank, Debit Accum Dep, Credit Cost, Credit Gain `4900` or Debit Loss `6900`), marks status `DISPOSED`, resets bookValue to 0.
  - Reports:
    - Asset Register: `GET /reports/fixed-assets/register` - comprehensive asset register including total cost, total accumulated depreciation, and net book value.
    - Depreciation Schedule: `GET /reports/fixed-assets/depreciation` - monthly schedules filtered by asset or month.
- **Scheduled Job**:
  - `DepreciationJob`: Runs on 1st of every month via `@Cron(CronExpression.EVERY_1ST_DAY_OF_MONTH_AT_MIDNIGHT)`.
- **Controllers & Endpoints**:
  - `POST /fixed-assets`
  - `GET /fixed-assets`
  - `GET /fixed-assets/:id`
  - `POST /fixed-assets/depreciation/run`
  - `POST /fixed-assets/:id/dispose`
  - `GET /reports/fixed-assets/register`
  - `GET /reports/fixed-assets/depreciation`
- **Validation**:
  - Full E2E suite `server/test/fixed-assets.e2e-spec.ts` passing (8/8 tests).
  - 100% test pass rate across all 16 test suites (233/233 tests).
  - Clean server and client production builds.

---
### Layer 6: Data Export Service (Priority: P2) - COMPLETED
- **Database Schema**:
  - `ExportJob`: `id`, `tenantId`, `status` (`PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`), `progressPercentage`, `s3Url`, `filePath`, `errorMessage`, `entityCounts` (JSONB), `fileSizeBytes`, `createdAt`, `completedAt`, `updatedAt`.
  - Cascading relation to owning `Tenant`.
- **Export Pipeline & Worker**:
  - `DataExportService`:
    - Full entity harvesting across all tenant models: Users (passwords strictly sanitized and redacted to `[REDACTED]`), Clients, Vendors, Products, Projects, Tasks, Invoices with items, Payments, Purchase Orders with items, Sales Orders with items, Expenses, Inventory, Fixed Assets with schedules and disposals, GL Journal Entries with lines, Subscriptions.
    - Audit log extraction: all tenant-isolated `ActivityLog` entries.
    - Metadata extraction: `schemaVersion` ("1.0.0"), `exportTimestamp`, `jobId`, `tenantId`, `tenantName`, `recordCount`, and individual `entityCounts`.
    - ZIP bundling using `AdmZip`: produces standard multi-part archives containing `entities.json`, `audit.json`, and `metadata.json`.
    - Local storage and S3 upload path resolution (`s3://lyfads-exports/{tenantId}/{jobId}.zip`).
- **Security & Presigned Download URLs**:
  - Cryptographic HMAC-SHA256 presigned token generation with 1-hour expiration (`expiresIn: 3600`).
  - Constant-time verification (`crypto.timingSafeEqual`) preventing replay and signature forgery.
  - Strict tenant isolation: prevents cross-tenant job creation, status polling, or download attempts.
- **Controllers & Endpoints**:
  - `POST /tenants/:id/export`: Initiates export job with optional `?sync=true` for deterministic processing.
  - `GET /exports/:jobId/status`: Returns job execution state, progress percentage, record counts, and storage URI.
  - `GET /exports/:jobId/download`: Returns presigned download URL or streams ZIP archive directly when `?direct=true` or `Accept: application/zip`.
  - `GET /exports/:jobId/file`: Publicly accessible download endpoint validated via signed URL tokens.
- **Validation**:
  - Full E2E suite `server/test/data-export.e2e-spec.ts` passing (10/10 tests).
  - 100% test pass rate across all 17 test suites (243/243 tests).
  - Clean server and client production builds.

---
### Layer 7: Observability & Health Checks (Priority: P3) - COMPLETED
- **Health Checks (`GET /health`)**:
  - `HealthService` with comprehensive multi-component status inspection:
    - **Database Connectivity**: Raw query ping (`SELECT 1`) with measured execution latency (`latencyMs`).
    - **Redis / Cache Connectivity**: `RateLimitService.checkRedisHealth()` with connection status and latency in Redis mode, or fallback in-memory operation status.
    - **Disk Space Probing**: `fs.statfsSync()` tracking volume capacity, available space, and free percentage (flagged `DEGRADED` if free space drops below 10%).
    - **Lifecycle Jobs Monitoring**: Ensures background batch jobs (e.g., exports, backups, depreciation) executed within the 2-hour SLA window.
  - Returns `{ status: "OK" | "DEGRADED", timestamp, uptimeSeconds, checks: { database, redis, disk, lifecycleJobs } }`.
  - Publicly accessible endpoint bypasses authentication and standard response envelope.
- **Prometheus Metrics Collection (`GET /metrics`)**:
  - Integrated `prom-client` v15.1.3:
    - Default Node.js process metrics (CPU usage, event loop lag, memory RSS/heap).
    - `http_requests_total`: Counter partitioned by `method`, `path` (normalized to avoid high-cardinality route IDs), and HTTP `status`.
    - `http_request_duration_seconds`: Histogram measuring response latency across standard distribution buckets.
    - `tenant_active_count`: Gauge tracking active tenants in real time.
    - `subscription_active_count`: Gauge tracking active subscriptions in real time.
  - Global `MetricsMiddleware` registered across all incoming HTTP routes.
  - Prometheus exposition format output (`text/plain; version=0.0.4; charset=utf-8`).
- **Alerting Rules & Observability Runbook**:
  - Documented in `docs/ALERTING_RULES.md`:
    - Database outage → PagerDuty (P1 Critical).
    - High error rate (>1% over 5m window) → Slack #alerts (P2 High).
    - Lifecycle job SLA breach (>2h elapsed) → Slack #lifecycle-alerts (P3 Warning).
    - Disk space threshold (<10% free) → PagerDuty / CloudWatch (P1 Critical).
    - Redis connectivity degraded → Slack #platform-health (P3 Warning).
- **Validation**:
  - Full E2E suite `server/test/observability.e2e-spec.ts` passing (5/5 tests).
  - 100% test pass rate across all 18 test suites (248/248 tests).
  - Clean server and client production builds.

---
### Layer 8: Segregation of Duties (SoD) Controls (Priority: P3) - COMPLETED
- **Database Schema**:
  - `Role`: Custom tenant-scoped roles with dynamic permission sets (`permissions: String[]`).
  - `UserRoleAssignment`: Many-to-many junction between users and roles scoped by tenant.
  - `UserPermission`: Direct user-level granular permissions.
  - `SoDConflictLog`: Dedicated audit record of prevented segregation of duties conflicts (`tenantId`, `userId`, `attemptedPermission`, `conflictRule`, `details`).
- **SoD Engine & Rules Configuration**:
  - `DEFAULT_SOD_RULES` in `server/src/modules/sod/config/sod-rules.config.ts`:
    - `vendor_payment_conflict`: Prevents users with `create_vendor` from receiving `approve_payment` (disbursement fraud prevention).
    - `journal_entry_conflict`: Prevents users with `create_journal_entry` from receiving `approve_journal_entry` (four-eyes principle on GL).
    - `po_payment_conflict`: Prevents users with `create_purchase_order` from receiving `approve_payment`.
    - `payroll_disbursement_conflict`: Prevents users with `create_payroll` from receiving `approve_payroll`.
- **Validation & Enforcement Service (`SoDService`)**:
  - Method `validateUserPermissions(userId, newPermission)`:
    - Resolves complete effective permissions of user (direct + assigned roles).
    - Checks candidate permissions for intra-role conflicts at definition time.
    - Evaluates incoming permissions against all configured SoD rules to prevent conflicting permission grants.
  - Method `logConflict(tenantId, userId, attemptedPermission, conflictRule, details)`:
    - Inserts into both `soDConflictLog` and centralized `ActivityLog` (`action: 'SOD_CONFLICT_PREVENTED'`).
- **Role Assignment & Access Control (`RolesController` & `RolesService`)**:
  - `POST /roles`: Creates new role with intra-conflict validation.
  - `GET /roles/sod/rules`: Retrieves active SoD conflict rules.
  - `GET /roles`: Lists tenant roles with user assignment counts.
  - `POST /roles/:id/assign-user`: Validates user permissions against the target role's permissions using `SoDService`. Rejects conflicting assignments with HTTP 403 and conflict details (`conflictRule`, `attemptedPermission`, `conflictingWith`).
  - `POST /roles/:id/unassign-user`: Unassigns roles to permit reconfiguration and duty rotation.
- **Validation**:
  - Full E2E suite `server/test/sod-controls.e2e-spec.ts` passing (10/10 tests).
  - 100% test pass rate across all 19 test suites (258/258 tests).
  - Clean server and client production builds.

---
### Layer 9: API Versioning (Priority: P4) - COMPLETED
- **URL Versioning & Prefix Architecture**:
  - Global API prefix: `/api` configured via `app.setGlobalPrefix('api', { exclude: ['health', 'metrics'] })`.
  - URI versioning: `app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })`.
  - All modern endpoints reside at `/api/v1/...` (e.g., `/api/v1/invoices`, `/api/v1/payments`, `/api/v1/gl/journal-entries`).
  - Response header `X-API-Version: 1` automatically included on version 1 endpoints.
- **Unsupported & Future Version Routing**:
  - Routes requesting unsupported or future versions (e.g., `/api/v2/...`) return standard HTTP 404 with structured error response until v2 implementations are deployed.
- **Deprecation & Sunset Notices for Legacy Routes**:
  - `handleApiVersioning` middleware intercepts legacy unversioned requests (e.g., `/invoices`, `/payments`, `/api/invoices`).
  - Automatically annotates responses with RFC deprecation headers:
    - `Deprecation: true`
    - `Sunset: 2027-04-01`
    - `X-API-Version: 1`
  - Rewrites internal request dispatch to `/api/v1/...` ensuring full backward-compatibility without breaking existing client integrations.
- **Version Neutral System Endpoints**:
  - Health checks (`GET /health`) and Prometheus metrics (`GET /metrics`) are designated with `@Controller({ version: VERSION_NEUTRAL })` and excluded from the global `/api` prefix, ensuring monitoring agents and orchestrators (Kubernetes, Prometheus) can query system probes at `/health` and `/metrics` without deprecation headers.
- **Validation**:
  - Dedicated E2E test suite `server/test/api-versioning.e2e-spec.ts` passing (9/9 tests).
  - Clean server and client production builds.

---
### Layer 10: Tenant Configuration & Feature Flags (Priority: P4) - COMPLETED
- **Database Schema**:
  - `TenantConfig`: JSONB-backed persistent configuration model linked 1:1 with `Tenant` (`id`, `tenantId` @unique, `config: Json`, `createdAt`, `updatedAt`).
  - Default tenant configuration structure:
    ```json
    {
      "fiscalYearStart": "04-01",
      "baseCurrency": "USD",
      "allowNegativeStock": false,
      "featureFlags": {
        "fixedAssets": true,
        "advancedPayroll": false,
        "betaReports": true
      }
    }
    ```
- **Tenant Configuration & Feature Flag Engine (`TenantConfigService`)**:
  - `getTenantConfig(tenantId)`: Returns current tenant configuration, auto-initializing with system defaults if not present and safely falling back for missing keys.
  - `updateTenantConfig(tenantId, updateDto)`: Merges partial updates with existing configurations, preserving untouched settings and sub-flags via upsert.
  - `isFeatureEnabled(tenantId, flagKey)`: Evaluates tenant-level feature flags in sub-millisecond time.
- **Decorator & Guard Enforcement (`@FeatureFlag` & `FeatureFlagGuard`)**:
  - Custom decorator `@FeatureFlag('flag_name')` tags controller classes or route handlers.
  - `FeatureFlagGuard` intercepts requests, resolves the authenticated tenant context, evaluates feature availability via `TenantConfigService`, and rejects unauthorized feature access with HTTP 403 Forbidden:
    `{ statusCode: 403, message: "Feature 'flag_name' not enabled for your plan/tenant", error: "Forbidden" }`.
- **Tenant Configuration API (`TenantConfigController`)**:
  - `GET /tenant-config`: Retrieves active tenant configuration (accessible by authenticated tenant members).
  - `PATCH /tenant-config`: Updates tenant settings and toggles feature flags (strictly restricted to `ADMIN` and `SUPER_ADMIN`).
  - `GET /tenant-config/features/:feature`: Lightweight endpoint to query single feature flag status `{ feature, enabled }`.
  - Guarded test/demo endpoints verifying real-time flag activation and deactivation.
- **Multi-Tenant Isolation**:
  - Strict tenant boundary isolation: changes to flags and configurations in one tenant have zero side-effects on peer tenants.
- **Validation**:
  - Dedicated E2E test suite `server/test/tenant-config.e2e-spec.ts` passing (10/10 tests).
  - Complete project test suite: 21/21 E2E test suites passing (277/277 tests).
  - 0 TypeScript compilation errors on `build:server` and `build:client`.

---
