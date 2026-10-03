# LYFADS ERP - Production Alerting Rules & Observability Runbook

## Overview
This document defines the production alerting policies, PromQL alert expressions, severity levels, escalation paths, and notification routing for LYFADS ERP SaaS.

Metrics are exported at `/metrics` using Prometheus format via `prom-client`.
System health state is monitored at `/health`.

---

## 1. Alerting Rules Summary

| Alert Name | Condition (PromQL) | Severity | Channel | Threshold | Window |
|---|---|---|---|---|---|
| `DatabaseDown` | `absent(up) or database_health_status == 0` | CRITICAL | PagerDuty | Ping failure | 1m |
| `HighHttpErrorRate` | `sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m])) > 0.01` | HIGH | Slack (#alerts-prod) | > 1.0% error rate | 5m |
| `DiskSpaceCriticallyLow` | `node_filesystem_free_bytes / node_filesystem_size_bytes < 0.10` | CRITICAL | PagerDuty | < 10% disk free | 2m |
| `LifecycleJobFailed` | `rate(lifecycle_job_failures_total[1h]) > 0` | HIGH | Slack (#alerts-jobs) | >= 1 failure | 5m |
| `LifecycleJobStale` | `time() - lifecycle_job_last_success_timestamp > 7200` | HIGH | Slack (#alerts-jobs) | > 2h without run | 15m |
| `RedisDown` | `rate_limit_redis_connected == 0` | MEDIUM | Slack (#alerts-infra) | Disconnected | 3m |
| `Elevated4xxClientErrors` | `sum(rate(http_requests_total{status=~"4.."}[5m])) / sum(rate(http_requests_total[5m])) > 0.10` | MEDIUM | Slack (#alerts-api) | > 10% 4xx rate | 10m |

---

## 2. Prometheus Alert Rule Definitions (YAML)

\`\`\`yaml
groups:
  - name: lyfads_erp_alerts
    rules:
      # CRITICAL: PostgreSQL Database Down
      - alert: DatabaseDown
        expr: up == 0
        for: 1m
        labels:
          severity: critical
          tier: database
        annotations:
          summary: "PostgreSQL database is unreachable"
          description: "LYFADS ERP cannot query PostgreSQL database. Incoming transactions are failing."
          runbook_url: "https://docs.lyfads.internal/runbooks/db-down"

      # HIGH: High 5xx HTTP Server Error Rate (> 1%)
      - alert: HighHttpErrorRate
        expr: (sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))) > 0.01
        for: 5m
        labels:
          severity: high
          tier: api
        annotations:
          summary: "HTTP 5xx error rate exceeded 1%"
          description: "5xx error rate is {{ $value | humanizePercentage }} over the last 5 minutes."
          runbook_url: "https://docs.lyfads.internal/runbooks/high-error-rate"

      # CRITICAL: Disk Space < 10%
      - alert: DiskSpaceCriticallyLow
        expr: (node_filesystem_free_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) < 0.10
        for: 2m
        labels:
          severity: critical
          tier: infrastructure
        annotations:
          summary: "Server disk space is below 10%"
          description: "Disk partition has only {{ $value | humanizePercentage }} free space remaining. Immediate cleanup required."
          runbook_url: "https://docs.lyfads.internal/runbooks/disk-cleanup"

      # HIGH: Lifecycle Job Failure / Staleness
      - alert: LifecycleJobStale
        expr: (time() - lifecycle_job_last_run_seconds) > 7200
        for: 15m
        labels:
          severity: high
          tier: jobs
        annotations:
          summary: "Scheduled lifecycle jobs have not run in > 2 hours"
          description: "Tenant export or depreciation cron has not reported a healthy run within the last 2 hours."
          runbook_url: "https://docs.lyfads.internal/runbooks/job-stale"

      # MEDIUM: Redis Cache / Rate Limiter Down
      - alert: RedisDown
        expr: rate_limit_redis_connected == 0
        for: 3m
        labels:
          severity: medium
          tier: cache
        annotations:
          summary: "Redis is disconnected; falling back to in-memory rate limiting"
          description: "Redis instance is unreachable. Multi-instance cluster sync degraded to single-process token buckets."
          runbook_url: "https://docs.lyfads.internal/runbooks/redis-down"
\`\`\`

---

## 3. Escalation Policies & Notification Routing

### PagerDuty (Critical Incidents)
- **Triggers**: `DatabaseDown`, `DiskSpaceCriticallyLow`.
- **Response SLA**: 15 minutes acknowledgment.
- **Escalation Path**: Primary On-Call Engineer -> Secondary On-Call -> Engineering Lead.

### Slack Notifications (#alerts-prod, #alerts-jobs)
- **Triggers**: `HighHttpErrorRate`, `LifecycleJobFailed`, `LifecycleJobStale`, `RedisDown`.
- **Response SLA**: 1 hour during business hours.

---

## 4. Remediation Runbooks

### 4.1 Database Outage Remediation
1. Verify database pooler status: `docker compose logs postgres` or Neon console.
2. Check PostgreSQL connection count: `SELECT count(*) FROM pg_stat_activity;`.
3. Check CPU/RAM saturation on DB host.
4. If corrupt, initiate PITR WAL restore per `docs/DR_RUNBOOK.md`.

### 4.2 High HTTP Error Rate Remediation
1. Inspect application logs: `docker compose logs -f server | grep "ERROR"`.
2. Check for third-party gateway timeouts (Stripe, Razorpay, Supabase).
3. Check rate limiting exhaustion or unhandled exceptions.
4. If a regression was deployed, roll back immediately to previous container image.

### 4.3 Disk Space Remediation
1. Inspect disk consumption: `df -h` or `du -sh /var/lib/docker/*`.
2. Prune old backups older than 30 days: `npm run prune-backups`.
3. Prune dangling Docker volumes: `docker system prune -f --volumes`.
4. Clean temporary export zips in `storage/exports/`.

