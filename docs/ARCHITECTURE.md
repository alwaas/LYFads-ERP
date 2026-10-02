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
