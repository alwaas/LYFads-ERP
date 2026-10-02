import {
  BadRequestException,
  CanActivate,
  ConflictException,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IdempotencyService } from './idempotency.service';
import {
  IDEMPOTENT_OPTIONS_KEY,
  IdempotentOptions,
} from './decorators/idempotent.decorator';

@Injectable()
export class IdempotencyGuard implements CanActivate {
  constructor(
    private readonly idempotencyService: IdempotencyService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest();
    const response = http.getResponse();

    const method = request.method?.toUpperCase();
    if (!['POST', 'PATCH', 'DELETE'].includes(method)) {
      return true;
    }

    const keyHeader =
      request.headers['idempotency-key'] ||
      request.headers['x-idempotency-key'];
    const key = Array.isArray(keyHeader) ? keyHeader[0] : keyHeader;

    const options = this.reflector.getAllAndOverride<IdempotentOptions>(
      IDEMPOTENT_OPTIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!key) {
      if (options?.required) {
        throw new BadRequestException('Idempotency-Key header is required');
      }
      return true;
    }

    const tenantId =
      request.user?.tenantId ||
      request.headers['x-tenant-id'] ||
      request.query?.tenantId ||
      request.body?.tenantId ||
      request.body?.metadata?.tenantId ||
      (await this.idempotencyService.getDefaultTenantId());
    const userId = request.user?.id || null;

    const path = request.originalUrl || request.url || request.path;
    const requestHash = this.idempotencyService.generateRequestHash(
      method,
      path,
      request.body,
    );

    const existing = await this.idempotencyService.findKey(key, tenantId);

    if (existing) {
      const isExpired = new Date(existing.expiresAt).getTime() < Date.now();

      if (isExpired) {
        await this.idempotencyService.deleteKey(key, tenantId);
      } else {
        if (existing.requestHash !== requestHash) {
          throw new ConflictException(
            'Idempotency key was used with a different request payload',
          );
        }

        if (existing.responseStatus !== null) {
          response.setHeader('X-Cache-Lookup', 'HIT');
          response.setHeader('Idempotent-Replayed', 'true');
          response.status(existing.responseStatus).json(existing.responseBody);
          return false;
        }

        throw new ConflictException(
          'A request with this idempotency key is currently being processed',
        );
      }
    }

    const expiresAt = this.idempotencyService.getExpiresAt(path);
    const claimed = await this.idempotencyService.claimKey(
      key,
      tenantId,
      userId,
      requestHash,
      expiresAt,
    );

    if (!claimed) {
      throw new ConflictException(
        'A request with this idempotency key is currently being processed',
      );
    }

    const originalSend = response.send.bind(response);
    const idempotencyService = this.idempotencyService;
    let captured = false;

    response.send = function (body: any) {
      if (!captured) {
        captured = true;
        const status = response.statusCode || 200;
        let parsed = body;
        if (typeof body === 'string') {
          try {
            parsed = JSON.parse(body);
          } catch (_) {}
        }

        const persistPromise =
          status < 500
            ? idempotencyService.saveResponse(key, tenantId, status, parsed)
            : idempotencyService.deleteKey(key, tenantId);

        persistPromise
          .catch(() => {})
          .finally(() => {
            originalSend(body);
          });
        return response;
      }

      return originalSend(body);
    };

    return true;
  }
}
