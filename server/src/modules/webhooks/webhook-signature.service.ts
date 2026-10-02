import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class WebhookSignatureService {
  private readonly logger = new Logger(WebhookSignatureService.name);
  private readonly secret: string;

  constructor() {
    this.secret =
      process.env.WEBHOOK_SECRET ||
      'whsec_test_secret_for_hardening_loop_12345';
  }

  generateSignature(payload: any): string {
    const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return crypto
      .createHmac('sha256', this.secret)
      .update(raw)
      .digest('hex');
  }

  verifySignature(payload: any, signature: string | undefined): boolean {
    if (!signature) {
      return false;
    }

    try {
      const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
      const computed = crypto
        .createHmac('sha256', this.secret)
        .update(raw)
        .digest('hex');

      // Strip common prefixes like "sha256=" or "t=...,v1=..."
      let cleanSignature = signature;
      if (signature.startsWith('sha256=')) {
        cleanSignature = signature.slice(7);
      } else if (signature.includes('v1=')) {
        const match = signature.match(/v1=([a-fA-F0-9]+)/);
        if (match) {
          cleanSignature = match[1];
        }
      }

      if (cleanSignature.length !== computed.length) {
        return false;
      }

      return crypto.timingSafeEqual(
        Buffer.from(cleanSignature, 'hex'),
        Buffer.from(computed, 'hex'),
      );
    } catch (error) {
      this.logger.warn(`Signature verification failed: ${error.message}`);
      return false;
    }
  }
}
