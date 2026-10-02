import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import * as crypto from 'crypto';

@Injectable()
export class IdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  async getDefaultTenantId(): Promise<string> {
    const tenant = await this.prisma.tenant.findFirst({ select: { id: true } });
    return tenant ? tenant.id : 'default';
  }

  generateRequestHash(method: string, path: string, body: any): string {
    const serializedBody = typeof body === 'object' && body !== null ? JSON.stringify(body) : String(body || '');
    return crypto
      .createHash('sha256')
      .update(`${method.toUpperCase()}:${path.toLowerCase()}:${serializedBody}`)
      .digest('hex');
  }

  getExpiresAt(path: string): Date {
    const isPayment = path.toLowerCase().includes('payment');
    const ttlMs = isPayment ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    return new Date(Date.now() + ttlMs);
  }

  async findKey(key: string, tenantId: string) {
    return this.prisma.idempotencyKey.findUnique({
      where: {
        key_tenantId: {
          key,
          tenantId,
        },
      },
    });
  }

  async claimKey(
    key: string,
    tenantId: string,
    userId: string | null,
    requestHash: string,
    expiresAt: Date,
  ): Promise<boolean> {
    try {
      await this.prisma.idempotencyKey.create({
        data: {
          key,
          tenantId,
          userId,
          requestHash,
          expiresAt,
          responseStatus: null,
          responseBody: undefined,
        },
      });
      return true;
    } catch (error: any) {
      if (error.code === 'P2002') {
        return false;
      }
      throw error;
    }
  }

  async saveResponse(
    key: string,
    tenantId: string,
    responseStatus: number,
    responseBody: any,
  ) {
    try {
      await this.prisma.idempotencyKey.update({
        where: {
          key_tenantId: {
            key,
            tenantId,
          },
        },
        data: {
          responseStatus,
          responseBody: responseBody !== undefined ? responseBody : {},
        },
      });
    } catch (error) {
      // Non-blocking
    }
  }

  async deleteKey(key: string, tenantId: string) {
    try {
      await this.prisma.idempotencyKey.deleteMany({
        where: {
          key,
          tenantId,
        },
      });
    } catch (error) {
      // Ignore
    }
  }
}
