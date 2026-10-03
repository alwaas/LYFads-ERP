import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';
import { execSync } from 'child_process';
import { PrismaClient } from '@prisma/client';

async function runDailyBaseBackup() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = process.env.BASE_BACKUP_DIR || path.join(process.cwd(), 'backups', 'base');
  fs.mkdirSync(backupDir, { recursive: true });

  const backupFilePath = path.join(backupDir, `lyfads_base_${timestamp}.json.gz`);
  console.log(`[${new Date().toISOString()}] Starting daily base backup to ${backupFilePath}...`);

  const dbUrl = process.env.DATABASE_URL;

  // Try pg_dump first if available in PATH
  let usedPgDump = false;
  try {
    const sqlPath = path.join(backupDir, `lyfads_base_${timestamp}.sql`);
    if (dbUrl) {
      execSync(`pg_dump "${dbUrl}" -f "${sqlPath}"`, { stdio: 'pipe' });
      const sqlBuffer = fs.readFileSync(sqlPath);
      const gzBuffer = zlib.gzipSync(sqlBuffer);
      fs.writeFileSync(backupFilePath, gzBuffer);
      fs.unlinkSync(sqlPath);
      usedPgDump = true;
      console.log(`✓ Completed pg_dump base backup: ${gzBuffer.length} bytes`);
    }
  } catch (pgErr) {
    console.log('pg_dump CLI not available or failed; using multi-tenant Prisma logical base dump fallback.');
  }

  if (!usedPgDump) {
    const prisma = new PrismaClient();
    try {
      const [
        tenants,
        users,
        clients,
        vendors,
        products,
        projects,
        tasks,
        invoices,
        invoiceItems,
        payments,
        purchaseOrders,
        purchaseOrderItems,
        salesOrders,
        salesOrderItems,
        expenses,
        inventory,
        journalEntries,
        journalEntryLines,
        subscriptions,
      ] = await Promise.all([
        prisma.tenant.findMany(),
        prisma.user.findMany(),
        prisma.client.findMany(),
        prisma.vendor.findMany(),
        prisma.product.findMany(),
        prisma.project.findMany(),
        prisma.task.findMany(),
        prisma.invoice.findMany(),
        prisma.invoiceItem.findMany(),
        prisma.payment.findMany(),
        prisma.purchaseOrder.findMany(),
        prisma.purchaseOrderItem.findMany(),
        prisma.salesOrder.findMany(),
        prisma.salesOrderItem.findMany(),
        prisma.expense.findMany(),
        prisma.inventory.findMany(),
        prisma.journalEntry.findMany(),
        prisma.journalEntryLine.findMany(),
        prisma.subscription.findMany(),
      ]);

      const baseDump = {
        version: '1.0.0',
        timestamp,
        type: 'FULL_BASE_BACKUP',
        tables: {
          tenants,
          users,
          clients,
          vendors,
          products,
          projects,
          tasks,
          invoices,
          invoiceItems,
          payments,
          purchaseOrders,
          purchaseOrderItems,
          salesOrders,
          salesOrderItems,
          expenses,
          inventory,
          journalEntries,
          journalEntryLines,
          subscriptions,
        },
      };

      const gzBuffer = zlib.gzipSync(Buffer.from(JSON.stringify(baseDump), 'utf8'));
      fs.writeFileSync(backupFilePath, gzBuffer);
      console.log(`✓ Completed Prisma base backup: ${gzBuffer.length} bytes`);
    } finally {
      await prisma.$disconnect();
    }
  }

  // Prune base backups older than 30 days
  const retentionDays = 30;
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const files = fs.readdirSync(backupDir);
  for (const file of files) {
    if (file.startsWith('lyfads_base_') && file.endsWith('.json.gz')) {
      const fullPath = path.join(backupDir, file);
      const stat = fs.statSync(fullPath);
      if (stat.mtimeMs < cutoff) {
        fs.unlinkSync(fullPath);
        console.log(`Pruned expired base backup: ${file}`);
      }
    }
  }

  console.log(`[${new Date().toISOString()}] Daily base backup finished successfully.`);
}

runDailyBaseBackup().catch((err) => {
  console.error('Daily base backup failed:', err);
  process.exit(1);
});
