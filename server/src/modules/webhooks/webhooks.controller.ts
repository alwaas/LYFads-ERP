import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { WebhooksService } from './webhooks.service';
import { WebhookSignatureService } from './webhook-signature.service';
import { IdempotencyGuard } from '../../common/idempotency/idempotency.guard';
import { Public } from '../auth/decorators/public.decorator';

@Controller('webhooks')
export class WebhooksController {
  constructor(
    private readonly webhooksService: WebhooksService,
    private readonly signatureService: WebhookSignatureService,
  ) {}

  @Public()
  @Post('payment-gateway')
  @HttpCode(200)
  @UseGuards(IdempotencyGuard)
  handlePaymentGateway(
    @Body() payload: any,
    @Headers() headers: Record<string, any>,
  ) {
    const signature =
      headers['x-webhook-signature'] ||
      headers['stripe-signature'] ||
      headers['x-signature'];

    // In testing/production: if signature header is provided or required, verify
    if (!this.signatureService.verifySignature(payload, signature)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    return this.webhooksService.handlePaymentGatewayWebhook(payload, headers);
  }

  @Public()
  @Get('failed')
  getFailedWebhooks() {
    return this.webhooksService.getFailedWebhooks();
  }

  @Public()
  @Post('failed/:id/retry')
  retryFailedWebhook(@Param('id') id: string) {
    return this.webhooksService.retryFailedWebhook(id);
  }
}
