import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';

function parseArgs() {
  const args = process.argv.slice(2);
  let tenantId: string | undefined;
  let timestamp: string | undefined;
  let filePath: string | undefined;

  for (const arg of args) {
    if (arg.startsWith('--tenantId=')) {
      tenantId = arg.split('=')[1]?.trim();
    } else if (arg.startsWith('--timestamp=')) {
      timestamp = arg.split('=')[1]?.trim();
    } else if (arg.startsWith('--file=')) {
      filePath = arg.split('=')[1]?.trim();
    }
  }

  return { tenantId, timestamp, filePath };
}

async function runRestore() {
  const { tenantId, timestamp, filePath: customFile } = parseArgs();

  if (!tenantId) {
    console.error('ERROR: --tenantId is required.');
    console.error('Usage: npm run restore-tenant -- --tenantId=TENANT_ID [--timestamp=YYYY-MM-DDTHH:MM:SS] [--file=/path/to/file.json.gz]');
    process.exit(1);
  }

  const baseDir = process.env.BACKUP_LOCAL_DIR || path.join(process.cwd(), 'backups', 'tenants', tenantId);

  let targetFile = customFile;
  if (!targetFile) {
    if (!fs.existsSync(baseDir)) {
      console.error(`ERROR: No backups directory found for tenant ${tenantId} at ${baseDir}`);
      process.exit(1);
    }

    const files = fs.readdirSync(baseDir).filter((f) => f.endsWith('.json.gz'));
    if (files.length === 0) {
      console.error(`ERROR: No .json.gz backup files found for tenant ${tenantId} in ${baseDir}`);
      process.exit(1);
    }

    if (timestamp) {
      const safeTime = timestamp.replace(/[:.]/g, '-');
      const match = files.find((f) => f.includes(safeTime) || f.includes(timestamp));
      if (!match) {
        console.error(`ERROR: No backup found matching timestamp ${timestamp}`);
        console.error(`Available backups:\n  ${files.join('\n  ')}`);
        process.exit(1);
      }
      targetFile = path.join(baseDir, match);
    } else {
      // Pick the latest backup by modified time
      files.sort((a, b) => {
        return fs.statSync(path.join(baseDir, b)).mtimeMs - fs.statSync(path.join(baseDir, a)).mtimeMs;
      });
      targetFile = path.join(baseDir, files[0]);
      console.log(`No timestamp specified; selecting most recent backup: ${files[0]}`);
    }
  }

  console.log(`[${new Date().toISOString()}] Reading backup file: ${targetFile}`);
  const gzBuffer = fs.readFileSync(targetFile);
  const jsonBuffer = zlib.gunzipSync(gzBuffer);
  const manifest = JSON.parse(jsonBuffer.toString('utf8'));

  if (manifest.tenantId !== tenantId) {
    console.error(`ERROR: Manifest tenantId (${manifest.tenantId}) does not match target tenantId (${tenantId})! Aborting.`);
    process.exit(1);
  }

  console.log(`[${new Date().toISOString()}] Manifest verified: Version ${manifest.version}, exported at ${manifest.timestamp}, containing ${manifest.recordCount} total records.`);

  const prisma = new PrismaClient();

  try {
    console.log(`[${new Date().toISOString()}] Restoring database records for tenant ${tenantId}...`);

    let restoredCount = 0;
    const tablesRestored: string[] = [];

    await prisma.$transaction(async (tx) => {
      // Delete existing records in dependency order
      const existingInvoices = await tx.invoice.findMany({ where: { tenantId }, select: { id: true } });
      if (existingInvoices.length > 0) {
        await tx.invoiceItem.deleteMany({ where: { invoiceId: { in: existingInvoices.map((i) => i.id) } } });
      }

      const existingPOs = await tx.purchaseOrder.findMany({ where: { tenantId }, select: { id: true } });
      if (existingPOs.length > 0) {
        await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: { in: existingPOs.map((p) => p.id) } } });
      }

      const existingSOs = await tx.salesOrder.findMany({ where: { tenantId }, select: { id: true } });
      if (existingSOs.length > 0) {
        await tx.salesOrderItem.deleteMany({ where: { salesOrderId: { in: existingSOs.map((s) => s.id) } } });
      }

      const existingJEs = await tx.journalEntry.findMany({ where: { tenantId }, select: { id: true } });
      if (existingJEs.length > 0) {
        await tx.journalEntryLine.deleteMany({ where: { journalEntryId: { in: existingJEs.map((j) => j.id) } } });
      }

      await tx.journalEntry.deleteMany({ where: { tenantId } });
      await tx.payment.deleteMany({ where: { tenantId } });
      await tx.invoice.deleteMany({ where: { tenantId } });
      await tx.salesOrder.deleteMany({ where: { tenantId } });
      await tx.purchaseOrder.deleteMany({ where: { tenantId } });
      await tx.inventory.deleteMany({ where: { tenantId } });
      await tx.expense.deleteMany({ where: { tenantId } });
      await tx.task.deleteMany({ where: { tenantId } });
      await tx.project.deleteMany({ where: { tenantId } });
      await tx.product.deleteMany({ where: { tenantId } });
      await tx.client.deleteMany({ where: { tenantId } });
      await tx.vendor.deleteMany({ where: { tenantId } });

      // Restore data from manifest
      for (const u of manifest.tables.users || []) {
        await tx.user.upsert({ where: { id: u.id }, create: { ...u }, update: { ...u } });
      }
      tablesRestored.push('users');
      restoredCount += (manifest.tables.users || []).length;

      for (const c of manifest.tables.clients || []) {
        await tx.client.create({ data: { ...c } });
      }
      tablesRestored.push('clients');
      restoredCount += (manifest.tables.clients || []).length;

      for (const v of manifest.tables.vendors || []) {
        await tx.vendor.create({ data: { ...v } });
      }
      tablesRestored.push('vendors');
      restoredCount += (manifest.tables.vendors || []).length;

      for (const p of manifest.tables.products || []) {
        await tx.product.create({ data: { ...p } });
      }
      tablesRestored.push('products');
      restoredCount += (manifest.tables.products || []).length;

      for (const pr of manifest.tables.projects || []) {
        await tx.project.create({ data: { ...pr } });
      }
      tablesRestored.push('projects');
      restoredCount += (manifest.tables.projects || []).length;

      for (const t of manifest.tables.tasks || []) {
        await tx.task.create({ data: { ...t } });
      }
      tablesRestored.push('tasks');
      restoredCount += (manifest.tables.tasks || []).length;

      for (const exp of manifest.tables.expenses || []) {
        await tx.expense.create({ data: { ...exp } });
      }
      tablesRestored.push('expenses');
      restoredCount += (manifest.tables.expenses || []).length;

      for (const inv of manifest.tables.invoices || []) {
        await tx.invoice.create({ data: { ...inv } });
      }
      tablesRestored.push('invoices');
      restoredCount += (manifest.tables.invoices || []).length;

      for (const itm of manifest.tables.invoiceItems || []) {
        await tx.invoiceItem.create({ data: { ...itm } });
      }
      tablesRestored.push('invoiceItems');
      restoredCount += (manifest.tables.invoiceItems || []).length;

      for (const pm of manifest.tables.payments || []) {
        await tx.payment.create({ data: { ...pm } });
      }
      tablesRestored.push('payments');
      restoredCount += (manifest.tables.payments || []).length;

      for (const po of manifest.tables.purchaseOrders || []) {
        await tx.purchaseOrder.create({ data: { ...po } });
      }
      tablesRestored.push('purchaseOrders');
      restoredCount += (manifest.tables.purchaseOrders || []).length;

      for (const poi of manifest.tables.purchaseOrderItems || []) {
        await tx.purchaseOrderItem.create({ data: { ...poi } });
      }
      tablesRestored.push('purchaseOrderItems');
      restoredCount += (manifest.tables.purchaseOrderItems || []).length;

      for (const so of manifest.tables.salesOrders || []) {
        await tx.salesOrder.create({ data: { ...so } });
      }
      tablesRestored.push('salesOrders');
      restoredCount += (manifest.tables.salesOrders || []).length;

      for (const soi of manifest.tables.salesOrderItems || []) {
        await tx.salesOrderItem.create({ data: { ...soi } });
      }
      tablesRestored.push('salesOrderItems');
      restoredCount += (manifest.tables.salesOrderItems || []).length;

      for (const item of manifest.tables.inventory || []) {
        await tx.inventory.create({ data: { ...item } });
      }
      tablesRestored.push('inventory');
      restoredCount += (manifest.tables.inventory || []).length;

      for (const je of manifest.tables.journalEntries || []) {
        await tx.journalEntry.create({ data: { ...je } });
      }
      tablesRestored.push('journalEntries');
      restoredCount += (manifest.tables.journalEntries || []).length;

      for (const jel of manifest.tables.journalEntryLines || []) {
        await tx.journalEntryLine.create({ data: { ...jel } });
      }
      tablesRestored.push('journalEntryLines');
      restoredCount += (manifest.tables.journalEntryLines || []).length;
    });

    console.log(`=============================================`);
    console.log(`✓ TENANT RESTORE SUCCESSFUL`);
    console.log(`  Tenant ID:        ${tenantId}`);
    console.log(`  Restored Records: ${restoredCount}`);
    console.log(`  Tables Restored:  ${tablesRestored.join(', ')}`);
    console.log(`=============================================`);
  } catch (err: any) {
    console.error(`❌ RESTORE FAILED: ${err.message}`);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runRestore();
