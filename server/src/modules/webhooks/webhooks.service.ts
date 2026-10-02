import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(private readonly prisma: PrismaService) {}

  async handlePaymentGatewayWebhook(payload: any, headers: Record<string, any>) {
    this.logger.log(`Received payment gateway webhook event: ${payload?.event || 'unknown'}`);
    return {
      received: true,
      eventId: payload?.id || payload?.eventId || `evt_${Date.now()}`,
      status: 'PROCESSED',
      timestamp: new Date().toISOString(),
    };
  }
}
