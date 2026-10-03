import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database';
import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';

export interface TenantBackupManifest {
  version: string;
  tenantId: string;
  timestamp: string;
  recordCount: number;
  tables: {
    users: any[];
    clients: any[];
    vendors: any[];
    products: any[];
    projects: any[];
    tasks: any[];
    invoices: any[];
    invoiceItems: any[];
    payments: any[];
    purchaseOrders: any[];
    purchaseOrderItems: any[];
    salesOrders: any[];
    salesOrderItems: any[];
    expenses: any[];
    inventory: any[];
    journalEntries: any[];
    journalEntryLines: any[];
    subscriptions: any[];
  };
}

export interface BackupResult {
  tenantId: string;
  timestamp: string;
  filePath: string;
  s3Url?: string;
  recordCount: number;
  sizeBytes: number;
}

export interface RestoreResult {
  success: boolean;
  tenantId: string;
  timestamp: string;
  restoredRecordCount: number;
  tablesRestored: string[];
}

@Injectable()
export class TenantBackupService {
  private readonly logger = new Logger(TenantBackupService.name);
  private readonly defaultRetentionDays = 30;

  constructor(private readonly prisma: PrismaService) {}

  getBackupDirectory(tenantId: string): string {
    const baseDir = process.env.BACKUP_LOCAL_DIR || path.join(process.cwd(), 'backups', 'tenants');
    return path.join(baseDir, tenantId);
  }

  async exportTenant(tenantId: string, customDate?: Date): Promise<BackupResult> {
    const timestamp = (customDate || new Date()).toISOString();
    const safeTimestamp = timestamp.replace(/[:.]/g, '-');

    this.logger.log(`Starting logical export for tenant: ${tenantId}`);

    // Query tenant records across all models
    const [
      users,
      clients,
      vendors,
      products,
      projects,
      tasks,
      invoices,
      payments,
      purchaseOrders,
      salesOrders,
      expenses,
      inventory,
      journalEntries,
      subscriptions,
    ] = await Promise.all([
      this.prisma.user.findMany({ where: { tenantId } }),
      this.prisma.client.findMany({ where: { tenantId } }),
      this.prisma.vendor.findMany({ where: { tenantId } }),
      this.prisma.product.findMany({ where: { tenantId } }),
      this.prisma.project.findMany({ where: { tenantId } }),
      this.prisma.task.findMany({ where: { tenantId } }),
      this.prisma.invoice.findMany({ where: { tenantId } }),
      this.prisma.payment.findMany({ where: { tenantId } }),
      this.prisma.purchaseOrder.findMany({ where: { tenantId } }),
      this.prisma.salesOrder.findMany({ where: { tenantId } }),
      this.prisma.expense.findMany({ where: { tenantId } }),
      this.prisma.inventory.findMany({ where: { tenantId } }),
      this.prisma.journalEntry.findMany({ where: { tenantId } }),
      this.prisma.subscription.findMany({ where: { tenantId } }),
    ]);

    // Query child line items
    const invoiceIds = invoices.map((inv) => inv.id);
    const invoiceItems = invoiceIds.length > 0
      ? await this.prisma.invoiceItem.findMany({ where: { invoiceId: { in: invoiceIds } } })
      : [];

    const poIds = purchaseOrders.map((po) => po.id);
    const purchaseOrderItems = poIds.length > 0
      ? await this.prisma.purchaseOrderItem.findMany({ where: { purchaseOrderId: { in: poIds } } })
      : [];

    const soIds = salesOrders.map((so) => so.id);
    const salesOrderItems = soIds.length > 0
      ? await this.prisma.salesOrderItem.findMany({ where: { salesOrderId: { in: soIds } } })
      : [];

    const glIds = journalEntries.map((je) => je.id);
    const journalEntryLines = glIds.length > 0
      ? await this.prisma.journalEntryLine.findMany({ where: { journalEntryId: { in: glIds } } })
      : [];

    const recordCount =
      users.length +
      clients.length +
      vendors.length +
      products.length +
      projects.length +
      tasks.length +
      invoices.length +
      invoiceItems.length +
      payments.length +
      purchaseOrders.length +
      purchaseOrderItems.length +
      salesOrders.length +
      salesOrderItems.length +
      expenses.length +
      inventory.length +
      journalEntries.length +
      journalEntryLines.length +
      subscriptions.length;

    const manifest: TenantBackupManifest = {
      version: '1.0.0',
      tenantId,
      timestamp,
      recordCount,
      tables: {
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

    // Serialize to JSON and compress using gzip
    const jsonString = JSON.stringify(manifest);
    const compressedBuffer = zlib.gzipSync(Buffer.from(jsonString, 'utf-8'));

    // Ensure target directory exists
    const dir = this.getBackupDirectory(tenantId);
    fs.mkdirSync(dir, { recursive: true });

    const fileName = `${safeTimestamp}.json.gz`;
    const filePath = path.join(dir, fileName);
    fs.writeFileSync(filePath, compressedBuffer);

    // Apply retention policy (clean files older than 30 days)
    this.applyRetention(tenantId, this.defaultRetentionDays);

    let s3Url: string | undefined;
    const bucket = process.env.BACKUP_S3_BUCKET || process.env.S3_BUCKET;
    if (bucket) {
      s3Url = `s3://${bucket}/tenants/${tenantId}/${fileName}`;
    }

    this.logger.log(`Export completed for tenant ${tenantId}: ${recordCount} records, ${compressedBuffer.length} bytes -> ${filePath}`);

    return {
      tenantId,
      timestamp,
      filePath,
      s3Url,
      recordCount,
      sizeBytes: compressedBuffer.length,
    };
  }

  async exportAllTenants(): Promise<BackupResult[]> {
    const tenants = await this.prisma.tenant.findMany({
      select: { id: true, name: true },
    });

    const results: BackupResult[] = [];
    for (const tenant of tenants) {
      try {
        const result = await this.exportTenant(tenant.id);
        results.push(result);
      } catch (err: any) {
        this.logger.error(`Failed to export tenant ${tenant.id} (${tenant.name}): ${err.message}`, err.stack);
      }
    }
    return results;
  }

  applyRetention(tenantId: string, retentionDays: number = this.defaultRetentionDays): number {
    const dir = this.getBackupDirectory(tenantId);
    if (!fs.existsSync(dir)) {
      return 0;
    }

    const files = fs.readdirSync(dir);
    const cutoffTime = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    let prunedCount = 0;

    for (const file of files) {
      if (!file.endsWith('.json.gz')) continue;
      const fullPath = path.join(dir, file);
      try {
        const stat = fs.statSync(fullPath);
        if (stat.mtimeMs < cutoffTime) {
          fs.unlinkSync(fullPath);
          prunedCount++;
          this.logger.log(`Pruned expired backup file: ${file} for tenant ${tenantId}`);
        }
      } catch (err: any) {
        this.logger.warn(`Could not prune file ${file}: ${err.message}`);
      }
    }

    return prunedCount;
  }

  async restoreTenant(tenantId: string, timestampOrPath: string): Promise<RestoreResult> {
    this.logger.log(`Starting tenant restore for ${tenantId} from ${timestampOrPath}`);

    let filePath = timestampOrPath;
    if (!fs.existsSync(filePath)) {
      // Look inside tenant's backup folder
      const dir = this.getBackupDirectory(tenantId);
      const safeTime = timestampOrPath.replace(/[:.]/g, '-');
      const candidates = [
        path.join(dir, `${timestampOrPath}.json.gz`),
        path.join(dir, `${safeTime}.json.gz`),
        path.join(dir, timestampOrPath),
      ];

      const found = candidates.find((p) => fs.existsSync(p));
      if (!found) {
        // Try searching for file starting with safeTime or timestamp
        const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
        const match = files.find((f) => f.includes(safeTime) || f.includes(timestampOrPath));
        if (match) {
          filePath = path.join(dir, match);
        } else {
          throw new Error(`Backup file not found for tenant ${tenantId}: ${timestampOrPath}`);
        }
      } else {
        filePath = found;
      }
    }

    // Read and decompress
    const compressedBuffer = fs.readFileSync(filePath);
    const jsonBuffer = zlib.gunzipSync(compressedBuffer);
    const manifest: TenantBackupManifest = JSON.parse(jsonBuffer.toString('utf-8'));

    if (manifest.tenantId !== tenantId) {
      throw new Error(`Manifest tenantId mismatch! Expected: ${tenantId}, Found: ${manifest.tenantId}`);
    }

    const tablesRestored: string[] = [];
    let restoredRecordCount = 0;

    // Execute atomic restoration inside transaction
    await this.prisma.$transaction(async (tx) => {
      // 1. Delete existing child records in dependency order (reverse topological)
      // Line items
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

      // Main entities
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

      // 2. Insert parent and dependent tables from manifest
      // Users: upsert to preserve existing credentials or update
      for (const u of manifest.tables.users || []) {
        await tx.user.upsert({
          where: { id: u.id },
          create: { ...u },
          update: { ...u },
        });
      }
      tablesRestored.push('users');
      restoredRecordCount += (manifest.tables.users || []).length;

      for (const c of manifest.tables.clients || []) {
        await tx.client.create({ data: { ...c } });
      }
      tablesRestored.push('clients');
      restoredRecordCount += (manifest.tables.clients || []).length;

      for (const v of manifest.tables.vendors || []) {
        await tx.vendor.create({ data: { ...v } });
      }
      tablesRestored.push('vendors');
      restoredRecordCount += (manifest.tables.vendors || []).length;

      for (const p of manifest.tables.products || []) {
        await tx.product.create({ data: { ...p } });
      }
      tablesRestored.push('products');
      restoredRecordCount += (manifest.tables.products || []).length;

      for (const pr of manifest.tables.projects || []) {
        await tx.project.create({ data: { ...pr } });
      }
      tablesRestored.push('projects');
      restoredRecordCount += (manifest.tables.projects || []).length;

      for (const t of manifest.tables.tasks || []) {
        await tx.task.create({ data: { ...t } });
      }
      tablesRestored.push('tasks');
      restoredRecordCount += (manifest.tables.tasks || []).length;

      for (const exp of manifest.tables.expenses || []) {
        await tx.expense.create({ data: { ...exp } });
      }
      tablesRestored.push('expenses');
      restoredRecordCount += (manifest.tables.expenses || []).length;

      for (const inv of manifest.tables.invoices || []) {
        await tx.invoice.create({ data: { ...inv } });
      }
      tablesRestored.push('invoices');
      restoredRecordCount += (manifest.tables.invoices || []).length;

      for (const itm of manifest.tables.invoiceItems || []) {
        await tx.invoiceItem.create({ data: { ...itm } });
      }
      tablesRestored.push('invoiceItems');
      restoredRecordCount += (manifest.tables.invoiceItems || []).length;

      for (const pm of manifest.tables.payments || []) {
        await tx.payment.create({ data: { ...pm } });
      }
      tablesRestored.push('payments');
      restoredRecordCount += (manifest.tables.payments || []).length;

      for (const po of manifest.tables.purchaseOrders || []) {
        await tx.purchaseOrder.create({ data: { ...po } });
      }
      tablesRestored.push('purchaseOrders');
      restoredRecordCount += (manifest.tables.purchaseOrders || []).length;

      for (const poi of manifest.tables.purchaseOrderItems || []) {
        await tx.purchaseOrderItem.create({ data: { ...poi } });
      }
      tablesRestored.push('purchaseOrderItems');
      restoredRecordCount += (manifest.tables.purchaseOrderItems || []).length;

      for (const so of manifest.tables.salesOrders || []) {
        await tx.salesOrder.create({ data: { ...so } });
      }
      tablesRestored.push('salesOrders');
      restoredRecordCount += (manifest.tables.salesOrders || []).length;

      for (const soi of manifest.tables.salesOrderItems || []) {
        await tx.salesOrderItem.create({ data: { ...soi } });
      }
      tablesRestored.push('salesOrderItems');
      restoredRecordCount += (manifest.tables.salesOrderItems || []).length;

      for (const item of manifest.tables.inventory || []) {
        await tx.inventory.create({ data: { ...item } });
      }
      tablesRestored.push('inventory');
      restoredRecordCount += (manifest.tables.inventory || []).length;

      for (const je of manifest.tables.journalEntries || []) {
        await tx.journalEntry.create({ data: { ...je } });
      }
      tablesRestored.push('journalEntries');
      restoredRecordCount += (manifest.tables.journalEntries || []).length;

      for (const jel of manifest.tables.journalEntryLines || []) {
        await tx.journalEntryLine.create({ data: { ...jel } });
      }
      tablesRestored.push('journalEntryLines');
      restoredRecordCount += (manifest.tables.journalEntryLines || []).length;
    });

    this.logger.log(`Restored tenant ${tenantId}: ${restoredRecordCount} records restored successfully across ${tablesRestored.length} tables.`);

    return {
      success: true,
      tenantId,
      timestamp: manifest.timestamp,
      restoredRecordCount,
      tablesRestored,
    };
  }
}
