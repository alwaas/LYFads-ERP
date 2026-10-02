import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { WebhooksService } from './webhooks.service';
import { IdempotencyGuard } from '../../common/idempotency/idempotency.guard';
import { Public } from '../auth/decorators/public.decorator';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Public()
  @Post('payment-gateway')
  @HttpCode(200)
  @UseGuards(IdempotencyGuard)
  handlePaymentGateway(
    @Body() payload: any,
    @Headers() headers: Record<string, any>,
  ) {
    return this.webhooksService.handlePaymentGatewayWebhook(payload, headers);
  }
}
