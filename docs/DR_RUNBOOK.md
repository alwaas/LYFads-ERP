# LYFADS ERP - Disaster Recovery (DR) Runbook

## 1. Objectives & Metrics
- **RTO (Recovery Time Objective)**: < 2 Hours (Target: 30 minutes for single tenant restore, 90 minutes for full cluster reconstruction).
- **RPO (Recovery Point Objective)**: < 15 Minutes (Target: Continuous WAL archiving + hourly logical tenant exports).

---

## 2. Backup Architecture & Topology

```
+-----------------------------------------------------------------------------------+
|                                  PostgreSQL                                       |
|   +---------------------------------------+  +---------------------------------+  |
|   |          Base Physical Dumps          |  |     Continuous WAL Archiving    |  |
|   |         (Daily via pg_dump)           |  |         (Archive Mode On)       |  |
|   +---------------------------------------+  +---------------------------------+  |
+---------------------------------------+-------------------------------------------+
                                        |
                                        v
+-----------------------------------------------------------------------------------+
|                        Tenant Logical Backup Pipeline                             |
|               (TenantExportJob running hourly via NestJS Scheduler)               |
|                                                                                   |
|  - Queries isolated tenant rows: Users, Clients, Invoices, GL, Orders, Inventory  |
|  - Gzip compressed JSON manifest (checksummed & versioned)                        |
|  - Automated 30-Day Retention Policy Pruning                                      |
|  - Storage: S3 `s3://lyfads-backups/tenants/{tenantId}/{timestamp}.json.gz`       |
|            & Local Failover `backups/tenants/{tenantId}/`                         |
+-----------------------------------------------------------------------------------+
```

---

## 3. Disaster Scenarios & Recovery Procedures

### Scenario 1: Per-Tenant Data Corruption / Accidental Deletion
When a tenant accidentally deletes crucial business data or suffers localized corruption:

1. **Identify Incident & Target Tenant**:
   - Determine `tenantId` from incident report or audit log.
   - Determine preferred recovery point timestamp (e.g. `2026-10-03T02:00:00Z`).

2. **Run Per-Tenant Restoration CLI**:
   ```bash
   # From root workspace:
   npm run restore-tenant -- --tenantId=<TARGET_TENANT_ID> --timestamp=2026-10-03T02:00:00Z

   # Or if targeting a specific backup file:
   npm run restore-tenant -- --tenantId=<TARGET_TENANT_ID> --file=/path/to/backup.json.gz
   ```

3. **Restoration Mechanics**:
   - Downloads/loads gzipped manifest.
   - Validates tenant ID and schema version.
   - Opens an atomic database transaction.
   - Cleans damaged tenant records in reverse topological order (children first).
   - Re-inserts entities in parent-first order preserving exact IDs and foreign keys.
   - Verifies record count matches manifest.

4. **Post-Restore Sanity Checks**:
   - Verify tenant users can log in.
   - Verify recent invoices and General Ledger balance (Debits = Credits).

---

### Scenario 2: Full Database / Infrastructure Catastrophe
When the entire PostgreSQL instance or host is destroyed:

1. **Provision New Database Instance**:
   - Spin up new PostgreSQL 16 container or managed instance (Neon / RDS).
   - Ensure environment variables are configured (`DATABASE_URL`).

2. **Restore Daily Base Backup**:
   ```bash
   # Execute base restore
   gunzip -c backups/base/lyfads_base_<LATEST_TIMESTAMP>.sql.gz | psql "$DATABASE_URL"
   ```

3. **Replay WAL Archives (PITR)**:
   - Configure `recovery.signal` and `restore_command`:
     ```ini
     restore_command = 'cp /var/lib/postgresql/wal_archive/%f %p'
     recovery_target_time = '2026-10-03 02:45:00 UTC'
     ```
   - Start PostgreSQL service to roll forward transaction logs to the desired minute.

4. **Reconcile with Hourly Tenant Snapshots**:
   - If WAL archives are incomplete, run `npm run restore-tenant` for all critical tenants using their latest hourly snapshots.

---

## 4. Retention Policy & Lifecycle Management
- **Local & S3 Retention**: 30 days.
- **Pruning Mechanism**: Built into `TenantBackupService.applyRetention()` and daily base backup script. Stale files older than 30 days are automatically pruned at each cycle.

---

## 5. Routine Disaster Recovery Drills
- Perform a simulated restore once every quarter on a staging tenant:
  1. Seed mock data into test tenant.
  2. Execute export.
  3. Mutate/delete test records.
  4. Run `npm run restore-tenant`.
  5. Validate 100% data parity.
