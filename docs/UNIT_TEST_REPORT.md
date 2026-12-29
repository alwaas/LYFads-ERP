# LYFads SaaS Enterprise ERP — Unit Test & Coverage Report

**Execution Date:** December 30, 2026  
**Command Executed:** `npm --prefix server run test:cov -- --verbose`  
**Result:** **PASS** (`Exit Code: 0`)  
**Summary:** **29 passed / 29 total test suites** | **125 passed / 125 total tests** | **0 snapshots** | **Duration: 125.044 s**

---

## 1. Executive Summary & Overall Coverage

| Metric | Overall Server (`src/`) | Notes |
|---|---:|---|
| **Test Suites** | **29 / 29 passed (100%)** | Expanded from 3 baseline suites (3 tests) to 29 suites (125 tests) |
| **Test Cases** | **125 / 125 passed (100%)** | 0 failed, 0 skipped |
| **Statements** | **21.10%** | Core business services range from 28%–100% covered |
| **Branches** | **18.87%** | Guardrails, validation & cross-tenant rejection paths tested |
| **Functions** | **19.79%** | Service business logic and guards targeted |
| **Lines** | **20.77%** | Modules, DTOs, controllers & utility layers unmocked |

> **Scope & Test Isolation Note:** All 29 suites are isolated NestJS unit tests (`*.spec.ts`) using Jest mocks (`PrismaService`, `ActivityLogsService`, `JwtService`, `GlService`, and `bcrypt`) against the server codebase (`server/src`). Frontend client (`client/package.json`) currently includes build (`tsc -b && vite build`) and lint scripts with no unit test runner (Vitest/Jest) configured.

---

## 2. Test Suite Inventory & Service Coverage Matrix

### Core SaaS Multi-Tenancy, Security & RBAC

| Test Suite | Tests Passed | Tested File | Stmts % | Branch % | Funcs % | Lines % | Key Scenarios Verified |
|---|---:|---|---:|---:|---:|---:|---|
| [tenants.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/tenants/tenants.service.spec.ts) | 10 | `tenants.service.ts` | 91.37% | 68.42% | 88.88% | 91.07% | Atomic tenant + admin user (`bcrypt.hash`) + employee (`EMP-ACM-001`) + default `TenantConfig` provisioning; duplicate slug/email `ConflictException`; `suspend`/`activate` idempotency; `NotFoundException`; `remove` |
| [tenants.controller.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/tenants/tenants.controller.spec.ts) | 1 | `tenants.controller.ts` | 72.00% | 75.00% | 12.50% | 69.56% | Controller DI definition smoke check |
| [auth.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/auth/auth.service.spec.ts) | 7 | `auth.service.ts` | 87.50% | 58.33% | 75.00% | 86.95% | Cross-tenant `tenantId` spoofing prevention & `SUPER_ADMIN` escalation downgrade for non-SUPER_ADMIN; duplicate email conflict; inactive tenant `ForbiddenException`; missing tenant `NotFoundException`; JWT signing + employee enrichment; invalid credential rejection |
| [guards.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/auth/guards/guards.spec.ts) | 8 | `roles.guard.ts` / `tenant-status.guard.ts` | 100% / 95.45% | 90% / 83.33% | 100% / 100% | 100% / 95% | `@Public()` bypass; ACTIVE vs SUSPENDED tenant blocking; missing tenant error; `@Roles()` allow/deny `ForbiddenException`; unauthenticated user denial |
| [sod.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/sod/sod.service.spec.ts) | 3 | `sod.service.ts` | 82.35% | 70.83% | 75.00% | 81.63% | Intra-candidate Segregation of Duties conflict (`PO_CREATE_VS_APPROVE`); cross-assignment conflict against DB permissions (`PAYROLL_PREPARE_VS_APPROVE`); allowed non-conflicting assignments |
| [tenant-config.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/tenant-config/tenant-config.service.spec.ts) | 3 | `tenant-config.service.ts` / `feature-flag.guard.ts` | 89.47% / 90.47% | 70.83% / 71.42% | 75% / 100% | 88.23% / 89.47% | Default tenant config auto-creation; feature-flag deep merge; `FeatureFlagGuard` allow/block enforcement |
| [app.controller.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/app.controller.spec.ts) | 1 | `app.controller.ts` | 100% | 75.00% | 100% | 100% | Root endpoint health check (`"Hello World!"`) |

### Sales, CRM & Digital Commerce

| Test Suite | Tests Passed | Tested File | Stmts % | Branch % | Funcs % | Lines % | Key Scenarios Verified |
|---|---:|---|---:|---:|---:|---:|---|
| [crm.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/crm/crm.service.spec.ts) | 7 | `crm.service.ts` | 65.75% | 44.64% | 66.66% | 64.78% | Cross-tenant create/assign/read blocking; duplicate tenant lead email rejection; stage-weighted sales pipeline forecasting & win-rate %; 1-click `convertLeadToClient` creating Client & setting Lead `WON` |
| [clients.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/clients/clients.service.spec.ts) | 3 | `clients.service.ts` | 47.05% | 61.29% | 33.33% | 43.75% | Tenant-scoped client creation with lowercase email normalization; cross-tenant spoofing rejection; duplicate email conflict |
| [sales-orders.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/sales-orders/sales-orders.service.spec.ts) | 4 | `sales-orders.service.ts` | 34.95% | 26.45% | 44.11% | 33.75% | Storefront `getCommerceCatalog` stock/low-stock mapping; empty cart rejection; client auto-provisioning & `SUBMITTED` commerce checkout; Commerce GMV, AOV, fulfillment rate & top-selling products analytics |

### Finance, Accounting & Fixed Assets

| Test Suite | Tests Passed | Tested File | Stmts % | Branch % | Funcs % | Lines % | Key Scenarios Verified |
|---|---:|---|---:|---:|---:|---:|---|
| [gl.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/gl/gl.service.spec.ts) | 4 | `gl.service.ts` | 92.00% | 83.33% | 85.71% | 90.47% | Balanced double-entry journal posting with sequential `JE-YYYY-NNNNN`; empty line & out-of-balance debit/credit `BadRequestException`; tenant-scoped `findOne` |
| [invoice.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/invoice/invoice.service.spec.ts) | 6 | `invoice.service.ts` | 28.50% | 25.38% | 44.82% | 28.19% | Tenant-scoped sequential `INV-YYYY-NNNNNN`; cross-tenant client rejection; empty item rejection; subtotal/tax/discount computation; blocking cancelled Sales Order invoicing |
| [payments.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/payments/payments.service.spec.ts) | 4 | `payments.service.ts` | 28.05% | 33.33% | 26.31% | 27.20% | Cross-tenant invoice blocking; missing invoice error; non-positive amount rejection; transactional payment + `paymentAllocation` + `allocations` reduction |
| [expenses.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/expenses/expenses.service.spec.ts) | 3 | `expenses.service.ts` | 62.96% | 61.11% | 50.00% | 60.00% | Expense creation + audit logging; cross-tenant `ForbiddenException`; missing expense `NotFoundException` |
| [fixed-assets.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/fixed-assets/fixed-assets.service.spec.ts) | 5 | `fixed-assets.service.ts` | 50.49% | 47.82% | 28.57% | 50.51% | Asset creation with tenant unique `assetCode`; invalid `salvageValue >= cost` rejection; monthly SLM depreciation math & GL `6010`/`1590` posting; monthly schedule idempotency |

### Supply Chain, Inventory, Manufacturing & Procurement

| Test Suite | Tests Passed | Tested File | Stmts % | Branch % | Funcs % | Lines % | Key Scenarios Verified |
|---|---:|---|---:|---:|---:|---:|---|
| [products.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/products/products.service.spec.ts) | 3 | `products.service.ts` | 40.47% | 42.85% | 33.33% | 37.50% | Tenant-unique SKU creation; duplicate SKU `ConflictException`; cross-tenant spoofing guard |
| [inventory.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/inventory/inventory.service.spec.ts) | 5 | `inventory.service.ts` | 46.15% | 38.23% | 40.00% | 43.67% | Total stock valuation, out-of-stock/low-stock counts & `CRITICAL`/`HEALTHY` days-remaining forecasting; transfer validation (`<= 0` & insufficient stock) + paired `ADJUSTMENT_OUT`/`ADJUSTMENT_IN` stock movements |
| [manufacturing.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/manufacturing/manufacturing.service.spec.ts) | 4 | `manufacturing.service.ts` | 86.02% | 62.50% | 82.60% | 85.48% | BOM component/routing/overhead unit-cost computation; missing BOM rejection; `PLANNED -> IN_PROGRESS` transition guard; QC inspection & `completeWorkOrder` atomic raw deduction + finished-goods stock-in + stats pass rate |
| [vendors.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/vendors/vendors.service.spec.ts) | 3 | `vendors.service.ts` | 40.90% | 50.00% | 28.57% | 38.09% | Tenant-scoped vendor creation; cross-tenant rejection; duplicate `vendorCode` conflict |
| [purchase-orders.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/purchase-orders/purchase-orders.service.spec.ts) | 4 | `purchase-orders.service.ts` | 34.34% | 20.25% | 44.73% | 32.58% | Cross-tenant vendor rejection on PO create; RFQ broadcast, multi-bid logging, `awardRfq` marking winner `ACCEPTED` / losers `REJECTED` & auto-generating PO; vendor spend analytics & fulfillment rate |

### HR, Payroll, Workforce & Projects BI

| Test Suite | Tests Passed | Tested File | Stmts % | Branch % | Funcs % | Lines % | Key Scenarios Verified |
|---|---:|---|---:|---:|---:|---:|---|
| [employees.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/employees/employees.service.spec.ts) | 4 | `employees.service.ts` | 60.86% | 65.38% | 50.00% | 59.09% | Atomic user+employee creation; cross-tenant rejection; duplicate email/`employeeCode` conflict; cross-tenant `findOne` blocking |
| [attendance.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/attendance/attendance.service.spec.ts) | 5 | `attendance.service.ts` | 76.31% | 52.17% | 83.33% | 75.67% | EMPLOYEE self-check-in guard; same-day duplicate check-in conflict; accurate decimal & formatted `workingHours` on check-out; missing check-in error; role-filtered `todayAttendance` |
| [leaves.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/leaves/leaves.service.spec.ts) | 5 | `leaves.service.ts` | 48.57% | 32.09% | 50.00% | 47.05% | Self-employee enforcement for `EMPLOYEE` role; invalid date range (`endDate < startDate`); overlapping leave conflict; blocking edits on colleague leaves |
| [payroll.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/payroll/payroll.service.spec.ts) | 6 | `payroll.service.ts` | 35.80% | 33.69% | 57.14% | 37.50% | Tenant-scoped monthly payroll persistence with PF/ESI/TDS decimals; cross-tenant employee & `findOne` rejection; duplicate month/year conflict; missing record error; `approve` transitioning status to `PAID` |
| [daily-work-reports.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/daily-work-reports/daily-work-reports.service.spec.ts) | 4 | `daily-work-reports.service.ts` | 31.11% | 24.21% | 28.57% | 29.54% | Self-employee binding for `EMPLOYEE` role; duplicate daily report per employee/date rejection; cross-tenant employee blocking; missing profile error |
| [projects.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/projects/projects.service.spec.ts) | 3 | `projects.service.ts` | 33.84% | 28.40% | 37.50% | 31.74% | Tenant-scoped project creation; duplicate `projectCode` conflict; cross-tenant client blocking |
| [tasks.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/tasks/tasks.service.spec.ts) | 4 | `tasks.service.ts` | 36.04% | 30.76% | 55.55% | 34.52% | Task creation within tenant; duplicate `taskCode` conflict; cross-tenant project `ForbiddenException`; missing project `NotFoundException` |
| [timesheets.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/timesheets/timesheets.service.spec.ts) | 3 | `timesheets.service.ts` | 38.63% | 42.10% | 25.00% | 35.71% | Timesheet logging for tenant employee; cross-tenant employee blocking; missing employee error |
| [reports.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/reports/reports.service.spec.ts) | 3 | `reports.service.ts` | 96.07% | 56.33% | 100% | 100% | Tenant-scoped dashboard counts; project profitability (timesheet labor cost, invoice revenue, `HIGH_MARGIN`/`LOSS_MAKING` tiers); Executive BI cross-pillar KPIs & 6-month P&L trends |

---

## 3. Observations & Coverage Gaps

1. **Test Failure Caught & Resolved During Run:**
   - Initial execution caught a mock structure omission in [payments.service.spec.ts](file:///d:/Projects/LYFads-ERP/server/src/modules/payments/payments.service.spec.ts) where `PaymentsService.create()` delegates to `PaymentsService.findOne()`, which computes remaining balances via `payment.allocations.reduce(...)`. Adding `findUnique` with `allocations` resolved the failure and confirmed all 125 tests pass.
2. **Remaining Uncovered Modules (0% unit coverage):**
   - Secondary/utility modules currently without `.spec.ts` files: `activity-logs` controller, `attachments`, `backup`, `comments`, `dashboard`, `data-export`, `health`, `invoice-items`, `kanban`, `milestones`, `notifications`, `project-timeline`, `roles`, `uploads`, `users`, `webhooks`, `common/*` middleware/filters/rate-limiter, HTTP controllers (except `app` and `tenants`), and `client/` frontend UI components.
3. **Recommended Next Testing Milestones:**
   - Run database-backed E2E tests (`npm run test:e2e`) against a test Postgres instance to exercise full Prisma SQL queries, JWT strategies, and HTTP controllers end-to-end.
   - Optionally add `vitest` + `@testing-library/react` to `client/` if unit tests on React forms and permission hooks (`usePermission`) are desired.
