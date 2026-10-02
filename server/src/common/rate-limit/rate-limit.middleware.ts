import { Injectable, NestMiddleware, HttpStatus } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { RateLimitService } from './rate-limit.service';

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  constructor(private readonly rateLimitService: RateLimitService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const path = req.baseUrl || req.path || req.url || '';
    if (
      path.startsWith('/health') ||
      path.startsWith('/metrics') ||
      path.startsWith('/favicon.ico') ||
      path.startsWith('/uploads/')
    ) {
      return next();
    }

    const tenantId = this.resolveTenantId(req);

    const result = await this.rateLimitService.consume(tenantId);

    // Set standard rate limit headers on response
    res.setHeader('X-RateLimit-Limit', String(result.limit));
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));

    if (result.isApproachingLimit) {
      res.setHeader('X-RateLimit-Warning', 'approaching-limit');
    }

    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds ?? 1));
      return res.status(HttpStatus.TOO_MANY_REQUESTS).json({
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Too Many Requests',
        error: 'Too Many Requests',
        retryAfter: result.retryAfterSeconds ?? 1,
      });
    }

    next();
  }

  private resolveTenantId(req: Request): string {
    // 1. From authenticated user context (if already populated)
    if ((req as any).user?.tenantId) {
      return (req as any).user.tenantId;
    }

    // 2. From x-tenant-id header
    const headerTenantId = req.headers['x-tenant-id'];
    if (typeof headerTenantId === 'string' && headerTenantId.trim()) {
      return headerTenantId.trim();
    }

    // 3. From JWT Bearer token in Authorization header
    const authHeader = req.headers['authorization'];
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const tenantFromJwt = this.extractTenantFromJwt(token);
      if (tenantFromJwt) {
        return tenantFromJwt;
      }
    }

    // 4. Fallback to client IP or 'anonymous'
    const ip = req.ip || req.socket?.remoteAddress;
    return ip ? `ip:${ip}` : 'anonymous';
  }

  private extractTenantFromJwt(token: string): string | null {
    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        // Handle base64url or base64 decoding
        let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        while (base64.length % 4 !== 0) {
          base64 += '=';
        }
        const payloadJson = Buffer.from(base64, 'base64').toString('utf8');
        const payload = JSON.parse(payloadJson);
        return payload.tenantId || payload.sub || null;
      }
    } catch {
      // Return null on malformed JWT
    }
    return null;
  }
}
