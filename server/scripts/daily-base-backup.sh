#!/bin/bash
set -e

# ==============================================================================
# LYFADS ERP - Daily Base Backup & WAL Archiving Script
# ==============================================================================

TIMESTAMP=$(date -u +"%Y-%m-%dT%H-%M-%SZ")
BACKUP_DIR="${BACKUP_DIR:-./backups/base}"
BACKUP_FILE="${BACKUP_DIR}/lyfads_base_${TIMESTAMP}.sql.gz"
S3_BUCKET="${BACKUP_S3_BUCKET:-lyfads-backups}"
RETENTION_DAYS=30

mkdir -p "${BACKUP_DIR}"

echo "[$(date)] Starting daily base backup..."

if [ -n "$DATABASE_URL" ]; then
  pg_dump "$DATABASE_URL" --format=custom --compress=9 --file="${BACKUP_FILE}"
else
  PGHOST="${PGHOST:-localhost}"
  PGPORT="${PGPORT:-5432}"
  PGUSER="${PGUSER:-postgres}"
  PGDATABASE="${PGDATABASE:-lyfads_erp}"
  
  pg_dump -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" --format=custom --compress=9 --file="${BACKUP_FILE}"
fi

echo "[$(date)] Base backup created at ${BACKUP_FILE}"

# S3 Upload if configured
if command -v aws &> /dev/null && [ -n "$S3_BUCKET" ]; then
  echo "[$(date)] Uploading to S3 s3://${S3_BUCKET}/base/$(basename "${BACKUP_FILE}")..."
  aws s3 cp "${BACKUP_FILE}" "s3://${S3_BUCKET}/base/$(basename "${BACKUP_FILE}")"
fi

# Prune old backups
find "${BACKUP_DIR}" -name "lyfads_base_*.sql.gz" -mtime +${RETENTION_DAYS} -exec rm -f {} \;
echo "[$(date)] Daily base backup finished."
