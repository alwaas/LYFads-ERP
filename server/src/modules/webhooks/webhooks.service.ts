import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { SubscriptionTier, SubscriptionStatus, FailedWebhookStatus } from '@prisma/client';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(private readonly prisma: PrismaService) {}

  async handlePaymentGatewayWebhook(payload: any, headers: Record<string, any>) {
    const eventId = payload?.id || payload?.eventId || payload?.data?.id || `evt_${Date.now()}`;
    const eventType = payload?.event || payload?.type || 'unknown';

    // Step 1: Event Deduplication
    const existing = await this.prisma.processedWebhookEvent.findUnique({
      where: { eventId },
    });

    if (existing) {
      this.logger.log(`Duplicate webhook event ignored: ${eventId}`);
      return {
        received: true,
        deduplicated: true,
        eventId,
        message: 'Duplicate event ignored',
        timestamp: new Date().toISOString(),
      };
    }

    try {
      // Step 2: Idempotent Subscription Updates
      if (
        eventType.includes('subscription') ||
        eventType === 'customer.subscription.updated' ||
        eventType === 'customer.subscription.created'
      ) {
        await this.processSubscriptionEvent(payload);
      }

      // Step 3: Record Processed Event
      await this.prisma.processedWebhookEvent.create({
        data: {
          eventId,
          eventType,
          source: 'payment-gateway',
          payload: payload || {},
        },
      });

      return {
        received: true,
        deduplicated: false,
        eventId,
        status: 'PROCESSED',
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      this.logger.error(`Webhook processing failed for event ${eventId}: ${error.message}`);

      // Step 4: Dead-Letter Queue (DLQ)
      await this.prisma.failedWebhook.create({
        data: {
          eventId,
          eventType,
          source: 'payment-gateway',
          payload: payload || {},
          headers: headers || {},
          error: error.message || 'Processing failed',
          status: FailedWebhookStatus.FAILED,
          retryCount: 0,
        },
      });

      throw error;
    }
  }

  async processSubscriptionEvent(payload: any) {
    const data = payload?.data || payload;
    const subscriptionId = data?.subscriptionId || data?.id || payload?.subscriptionId;
    const tenantId = data?.tenantId || payload?.tenantId || data?.metadata?.tenantId;

    if (!subscriptionId || !tenantId) {
      return;
    }

    const tierStr = (data?.tier || payload?.tier || 'STARTER').toUpperCase();
    const tier =
      tierStr === 'ENTERPRISE'
        ? SubscriptionTier.ENTERPRISE
        : tierStr === 'BUSINESS'
          ? SubscriptionTier.BUSINESS
          : SubscriptionTier.STARTER;

    const statusStr = (data?.status || payload?.status || 'ACTIVE').toUpperCase();
    const status =
      statusStr in SubscriptionStatus
        ? (statusStr as SubscriptionStatus)
        : SubscriptionStatus.ACTIVE;

    const currentPeriodEnd = data?.currentPeriodEnd
      ? new Date(data.currentPeriodEnd)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const maxUsers = tier === SubscriptionTier.ENTERPRISE ? 500 : tier === SubscriptionTier.BUSINESS ? 50 : 10;
    const maxStorage = tier === SubscriptionTier.ENTERPRISE ? 102400 : tier === SubscriptionTier.BUSINESS ? 10240 : 1024;

    const currentSub = await this.prisma.subscription.findUnique({
      where: { subscriptionId },
    });

    // Idempotent Upsert based on subscriptionId
    await this.prisma.subscription.upsert({
      where: { subscriptionId },
      create: {
        subscriptionId,
        tenantId,
        tier,
        status,
        currentPeriodEnd,
        maxUsers,
        maxStorage,
      },
      update: {
        tier,
        status,
        currentPeriodEnd,
        maxUsers,
        maxStorage,
      },
    });

    // Entitlement recalculation only on status or tier change
    if (!currentSub || currentSub.status !== status || currentSub.tier !== tier) {
      this.logger.log(
        `Recalculating entitlements for tenant ${tenantId}: Tier=${tier}, Users=${maxUsers}, Storage=${maxStorage}`,
      );
      await this.prisma.tenant.updateMany({
        where: { id: tenantId },
        data: {
          maxUsers,
          maxStorage,
        },
      });
    }
  }

  async getFailedWebhooks() {
    return this.prisma.failedWebhook.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async retryFailedWebhook(id: string) {
    const failed = await this.prisma.failedWebhook.findUnique({
      where: { id },
    });

    if (!failed) {
      throw new NotFoundException('Failed webhook not found');
    }

    if (failed.retryCount >= 3) {
      this.logger.error(
        `PLATFORM ADMIN ALERT: Failed webhook ${id} (Event: ${failed.eventId}) exceeded maximum retry attempts (3)!`,
      );
      throw new BadRequestException(
        'Maximum retry attempts (3) exceeded. Platform admin alerted.',
      );
    }

    // Increment retry count
    const updated = await this.prisma.failedWebhook.update({
      where: { id },
      data: {
        retryCount: { increment: 1 },
      },
    });

    try {
      await this.processSubscriptionEvent(failed.payload);

      await this.prisma.failedWebhook.update({
        where: { id },
        data: {
          status: FailedWebhookStatus.RESOLVED,
        },
      });

      return {
        success: true,
        message: 'Webhook retried and resolved successfully',
        retryCount: updated.retryCount,
      };
    } catch (err: any) {
      if (updated.retryCount >= 3) {
        this.logger.error(
          `PLATFORM ADMIN ALERT: Failed webhook ${id} reached 3 retries and failed again: ${err.message}`,
        );
      }
      throw err;
    }
  }
}
