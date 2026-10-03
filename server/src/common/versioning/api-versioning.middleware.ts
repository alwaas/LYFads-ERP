import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

export function handleApiVersioning(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if ((req as any)._isVersionProcessed) {
    return next();
  }

  const rawUrl = req.originalUrl || req.url || '';
  const path = rawUrl.split('?')[0];

  // Exclude health checks, metrics, Swagger docs, uploads, root
  if (
    path === '' ||
    path === '/' ||
    path.startsWith('/health') ||
    path.startsWith('/metrics') ||
    path.startsWith('/docs') ||
    path.startsWith('/uploads')
  ) {
    return next();
  }

  // Check if client is requesting unsupported/future version v2
  if (path.startsWith('/api/v2')) {
    return res.status(404).json({
      statusCode: 404,
      message: `Cannot ${req.method} ${path}`,
      error: 'Not Found',
    });
  }

  // Check if client is using modern versioned route: /api/v1/...
  if (path.startsWith('/api/v1')) {
    (req as any)._isVersionProcessed = true;
    res.setHeader('X-API-Version', '1');
    return next();
  }

  // Legacy unversioned request (either /api/... or /...)
  (req as any)._isVersionProcessed = true;
  res.setHeader('Deprecation', 'true');
  res.setHeader('Sunset', '2027-04-01');
  res.setHeader('X-API-Version', '1');

  const query = rawUrl.includes('?')
    ? rawUrl.substring(rawUrl.indexOf('?'))
    : '';

  let targetPath: string;
  if (path.startsWith('/api/')) {
    targetPath = '/api/v1' + path.substring('/api'.length);
  } else {
    targetPath = '/api/v1' + (path.startsWith('/') ? path : '/' + path);
  }

  req.url = targetPath + query;
  return next();
}

@Injectable()
export class ApiVersioningMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    return handleApiVersioning(req, res, next);
  }
}

