import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database';
import { ConfigService } from '@nestjs/config';
import { ExportJobStatus } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/types/auth-user.type';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import AdmZip from 'adm-zip';

export interface ExportMetadata {
  schemaVersion: string;
  exportTimestamp: string;
  jobId: string;
  tenantId: string;
  tenantName: string;
  recordCount: number;
  entityCounts: Record<string, number>;
  auditLogCount: number;
}

@Injectable()
export class DataExportService {
  private readonly logger = new Logger(DataExportService.name);
  private readonly secretKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.secretKey =
      this.configService.get<string>('JWT_SECRET') ||
      process.env.JWT_SECRET ||
      'lyfads-export-signing-secret';
  }

  getExportDirectory(tenantId: string): string {
    const baseDir =
      process.env.EXPORT_LOCAL_DIR ||
      path.join(process.cwd(), 'storage', 'exports');
    const tenantDir = path.join(baseDir, tenantId);
    if (!fs.existsSync(tenantDir)) {
      fs.mkdirSync(tenantDir, { recursive: true });
    }
    return tenantDir;
  }

  /**
   * Initiates an export job for a tenant
   */
  async createExportJob(
    tenantId: string,
    requestingUser: AuthenticatedUser,
    sync = false,
  ) {
    if (
      requestingUser.role !== 'SUPER_ADMIN' &&
      requestingUser.tenantId !== tenantId
    ) {
      throw new ForbiddenException(
        'You do not have permission to export data for this tenant',
      );
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${tenantId} not found`);
    }

    const job = await this.prisma.exportJob.create({
      data: {
        tenantId,
        status: ExportJobStatus.PENDING,
        progressPercentage: 0,
      },
    });

    this.logger.log(`Created export job ${job.id} for tenant ${tenantId}`);

    if (sync) {
      await this.processExportJob(job.id);
      const updated = await this.prisma.exportJob.findUnique({
        where: { id: job.id },
      });
      return {
        jobId: updated!.id,
        status: updated!.status,
        tenantId: updated!.tenantId,
        progressPercentage: updated!.progressPercentage,
        s3Url: updated!.s3Url,
        createdAt: updated!.createdAt,
        completedAt: updated!.completedAt,
      };
    }

    // Asynchronously process the export job
    setImmediate(() => {
      this.processExportJob(job.id).catch((err) => {
        this.logger.error(`Error processing export job ${job.id}:`, err);
      });
    });

    return {
      jobId: job.id,
      status: job.status,
      tenantId: job.tenantId,
      progressPercentage: 0,
      createdAt: job.createdAt,
    };
  }

  /**
   * Core worker: queries all tenant entities, packages into ZIP archive, and saves
   */
  async processExportJob(jobId: string): Promise<void> {
    const job = await this.prisma.exportJob.findUnique({
      where: { id: jobId },
      include: { tenant: true },
    });

    if (!job) {
      this.logger.error(`Export job ${jobId} not found for processing`);
      return;
    }

    try {
      // Step 1: Update status to PROCESSING
      await this.prisma.exportJob.update({
        where: { id: jobId },
        data: {
          status: ExportJobStatus.PROCESSING,
          progressPercentage: 10,
        },
      });

      const tenantId = job.tenantId;

      // Step 2: Query all tenant entities across all modules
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
        inventories,
        fixedAssets,
        journalEntries,
        subscriptions,
      ] = await Promise.all([
        this.prisma.user.findMany({ where: { tenantId } }),
        this.prisma.client.findMany({ where: { tenantId } }),
        this.prisma.vendor.findMany({ where: { tenantId } }),
        this.prisma.product.findMany({ where: { tenantId } }),
        this.prisma.project.findMany({ where: { tenantId } }),
        this.prisma.task.findMany({ where: { tenantId } }),
        this.prisma.invoice.findMany({
          where: { tenantId },
          include: { items: true },
        }),
        this.prisma.payment.findMany({ where: { tenantId } }),
        this.prisma.purchaseOrder.findMany({
          where: { tenantId },
          include: { items: true },
        }),
        this.prisma.salesOrder.findMany({
          where: { tenantId },
          include: { items: true },
        }),
        this.prisma.expense.findMany({ where: { tenantId } }),
        this.prisma.inventory.findMany({ where: { tenantId } }),
        this.prisma.fixedAsset.findMany({
          where: { tenantId },
          include: { schedules: true, disposals: true },
        }),
        this.prisma.journalEntry.findMany({
          where: { tenantId },
          include: { lines: true },
        }),
        this.prisma.subscription.findMany({ where: { tenantId } }),
      ]);

      await this.prisma.exportJob.update({
        where: { id: jobId },
        data: { progressPercentage: 50 },
      });

      // Redact sensitive password hashes
      const sanitizedUsers = users.map((u) => {
        const { password, ...safe } = u;
        return { ...safe, password: '[REDACTED]' };
      });

      // Step 3: Fetch audit logs
      const activityLogs = await this.prisma.activityLog.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
      });

      await this.prisma.exportJob.update({
        where: { id: jobId },
        data: { progressPercentage: 70 },
      });

      // Construct entity dictionary
      const entities = {
        users: sanitizedUsers,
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
        inventory: inventories,
        fixedAssets,
        journalEntries,
        subscriptions,
      };

      const entityCounts: Record<string, number> = {
        users: sanitizedUsers.length,
        clients: clients.length,
        vendors: vendors.length,
        products: products.length,
        projects: projects.length,
        tasks: tasks.length,
        invoices: invoices.length,
        payments: payments.length,
        purchaseOrders: purchaseOrders.length,
        salesOrders: salesOrders.length,
        expenses: expenses.length,
        inventory: inventories.length,
        fixedAssets: fixedAssets.length,
        journalEntries: journalEntries.length,
        subscriptions: subscriptions.length,
      };

      const totalEntityRecords = Object.values(entityCounts).reduce(
        (sum, count) => sum + count,
        0,
      );

      const metadata: ExportMetadata = {
        schemaVersion: '1.0.0',
        exportTimestamp: new Date().toISOString(),
        jobId,
        tenantId,
        tenantName: job.tenant.name,
        recordCount: totalEntityRecords + activityLogs.length,
        entityCounts,
        auditLogCount: activityLogs.length,
      };

      // Step 4: Generate ZIP archive
      const zip = new AdmZip();
      zip.addFile(
        'entities.json',
        Buffer.from(JSON.stringify(entities, null, 2), 'utf8'),
      );
      zip.addFile(
        'audit.json',
        Buffer.from(JSON.stringify(activityLogs, null, 2), 'utf8'),
      );
      zip.addFile(
        'metadata.json',
        Buffer.from(JSON.stringify(metadata, null, 2), 'utf8'),
      );

      await this.prisma.exportJob.update({
        where: { id: jobId },
        data: { progressPercentage: 85 },
      });

      const tenantDir = this.getExportDirectory(tenantId);
      const zipFileName = `${jobId}.zip`;
      const filePath = path.join(tenantDir, zipFileName);

      // Write zip file to local storage
      const zipBuffer = zip.toBuffer();
      fs.writeFileSync(filePath, zipBuffer);

      const s3Url = `s3://lyfads-exports/${tenantId}/${jobId}.zip`;

      // Step 5: Mark COMPLETED
      await this.prisma.exportJob.update({
        where: { id: jobId },
        data: {
          status: ExportJobStatus.COMPLETED,
          progressPercentage: 100,
          completedAt: new Date(),
          s3Url,
          filePath,
          fileSizeBytes: zipBuffer.length,
          entityCounts,
        },
      });

      this.logger.log(
        `Export job ${jobId} completed successfully. Archive size: ${zipBuffer.length} bytes`,
      );
    } catch (err: any) {
      this.logger.error(`Export job ${jobId} failed: ${err.message}`, err.stack);
      await this.prisma.exportJob.update({
        where: { id: jobId },
        data: {
          status: ExportJobStatus.FAILED,
          errorMessage: err.message,
        },
      });
    }
  }

  /**
   * Retrieves status of an export job with strict tenant isolation
   */
  async getJobStatus(jobId: string, requestingUser: AuthenticatedUser) {
    const job = await this.prisma.exportJob.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new NotFoundException(`Export job with ID ${jobId} not found`);
    }

    if (
      requestingUser.role !== 'SUPER_ADMIN' &&
      requestingUser.tenantId !== job.tenantId
    ) {
      throw new ForbiddenException(
        'Access to this export job is restricted to the owning tenant',
      );
    }

    return {
      jobId: job.id,
      tenantId: job.tenantId,
      status: job.status,
      progressPercentage: job.progressPercentage,
      s3Url: job.s3Url,
      fileSizeBytes: job.fileSizeBytes,
      entityCounts: job.entityCounts,
      errorMessage: job.errorMessage,
      createdAt: job.createdAt,
      completedAt: job.completedAt,
    };
  }

  /**
   * Generates a signed download URL (valid for 1 hour)
   */
  async getJobDownload(jobId: string, requestingUser: AuthenticatedUser) {
    const job = await this.prisma.exportJob.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new NotFoundException(`Export job with ID ${jobId} not found`);
    }

    if (
      requestingUser.role !== 'SUPER_ADMIN' &&
      requestingUser.tenantId !== job.tenantId
    ) {
      throw new ForbiddenException(
        'Access to this export job is restricted to the owning tenant',
      );
    }

    if (job.status !== ExportJobStatus.COMPLETED) {
      throw new BadRequestException(
        `Export job is not completed yet (current status: ${job.status})`,
      );
    }

    const token = this.generateDownloadToken(job.id, job.tenantId, 3600);
    const downloadUrl = `/exports/${job.id}/file?token=${token}`;

    return {
      jobId: job.id,
      status: job.status,
      downloadUrl,
      s3Url: job.s3Url,
      expiresIn: 3600,
    };
  }

  /**
   * Resolves the export file path after verifying authorization (via user or token)
   */
  async getExportFilePath(
    jobId: string,
    requestingUser?: AuthenticatedUser,
    token?: string,
  ): Promise<{ filePath: string; fileName: string }> {
    const job = await this.prisma.exportJob.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new NotFoundException(`Export job with ID ${jobId} not found`);
    }

    if (token) {
      this.verifyDownloadToken(token, job.id, job.tenantId);
    } else if (requestingUser) {
      if (
        requestingUser.role !== 'SUPER_ADMIN' &&
        requestingUser.tenantId !== job.tenantId
      ) {
        throw new ForbiddenException(
          'Access to this export job is restricted to the owning tenant',
        );
      }
    } else {
      throw new ForbiddenException('Authentication or valid token required');
    }

    if (job.status !== ExportJobStatus.COMPLETED || !job.filePath) {
      throw new BadRequestException('Export file is not available');
    }

    if (!fs.existsSync(job.filePath)) {
      throw new NotFoundException('Export file was not found on disk');
    }

    return {
      filePath: job.filePath,
      fileName: `lyfads-export-${job.tenantId}-${job.id}.zip`,
    };
  }

  /**
   * Generates a signed token for presigned download URL
   */
  generateDownloadToken(
    jobId: string,
    tenantId: string,
    expiresInSeconds = 3600,
  ): string {
    const expiresAt = Date.now() + expiresInSeconds * 1000;
    const payload = `${jobId}:${tenantId}:${expiresAt}`;
    const hmac = crypto
      .createHmac('sha256', this.secretKey)
      .update(payload)
      .digest('hex');

    const tokenData = JSON.stringify({ jobId, tenantId, exp: expiresAt, sig: hmac });
    return Buffer.from(tokenData, 'utf8').toString('base64url');
  }

  /**
   * Verifies the presigned download token
   */
  verifyDownloadToken(token: string, expectedJobId: string, expectedTenantId: string): void {
    try {
      const decoded = Buffer.from(token, 'base64url').toString('utf8');
      const { jobId, tenantId, exp, sig } = JSON.parse(decoded);

      if (jobId !== expectedJobId || tenantId !== expectedTenantId) {
        throw new ForbiddenException('Invalid token for this export job');
      }

      if (Date.now() > exp) {
        throw new ForbiddenException('Download token has expired');
      }

      const expectedPayload = `${jobId}:${tenantId}:${exp}`;
      const expectedHmac = crypto
        .createHmac('sha256', this.secretKey)
        .update(expectedPayload)
        .digest('hex');

      const sigBuf = Buffer.from(sig, 'hex');
      const expectedBuf = Buffer.from(expectedHmac, 'hex');

      if (
        sigBuf.length !== expectedBuf.length ||
        !crypto.timingSafeEqual(sigBuf, expectedBuf)
      ) {
        throw new ForbiddenException('Invalid token signature');
      }
    } catch (err: any) {
      if (err instanceof ForbiddenException) throw err;
      throw new ForbiddenException('Invalid or malformed download token');
    }
  }
}

