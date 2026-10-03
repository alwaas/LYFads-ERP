import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../../database';
import { SubscriptionTier } from '@prisma/client';
import Redis from 'ioredis';

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds?: number;
  isApproachingLimit: boolean;
}

interface InMemoryBucket {
  tokens: number;
  lastRefill: number;
  capacity: number;
}

@Injectable()
export class RateLimitService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RateLimitService.name);
  private redisClient: Redis | null = null;
  private isRedisConnected = false;
  private readonly inMemoryBuckets = new Map<string, InMemoryBucket>();
  private readonly limitOverrides = new Map<string, number>();
  private readonly tierCache = new Map<
    string,
    { tier: SubscriptionTier; expiresAt: number }
  >();

  // Plan-based limits: Starter: 100 req/min, Business: 1000 req/min, Enterprise: 5000 req/min
  public readonly PLAN_LIMITS: Record<SubscriptionTier, number> = {
    [SubscriptionTier.STARTER]: 100,
    [SubscriptionTier.BUSINESS]: 1000,
    [SubscriptionTier.ENTERPRISE]: 5000,
  };

  private readonly DEFAULT_LIMIT = 100;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    this.initRedis();
  }

  onModuleDestroy() {
    if (this.redisClient) {
      try {
        this.redisClient.disconnect();
      } catch {
        // Ignore errors during shutdown
      }
    }
  }

  private initRedis() {
    const redisUrl = process.env.REDIS_URL;
    const redisHost = process.env.REDIS_HOST;
    const redisPort = process.env.REDIS_PORT
      ? parseInt(process.env.REDIS_PORT, 10)
      : 6379;

    try {
      if (redisUrl) {
        this.redisClient = new Redis(redisUrl, {
          lazyConnect: true,
          enableOfflineQueue: false,
          maxRetriesPerRequest: 1,
          retryStrategy: () => null,
        });
      } else if (redisHost) {
        this.redisClient = new Redis({
          host: redisHost,
          port: redisPort,
          lazyConnect: true,
          enableOfflineQueue: false,
          maxRetriesPerRequest: 1,
          retryStrategy: () => null,
        });
      }

      if (this.redisClient) {
        this.redisClient.on('connect', () => {
          this.isRedisConnected = true;
          this.logger.log('Redis connected successfully for rate limiting');
        });
        this.redisClient.on('error', (err) => {
          this.isRedisConnected = false;
          this.logger.warn(
            `Redis error: ${err.message}. Using in-memory fallback.`,
          );
        });
        this.redisClient.connect().catch((err) => {
          this.isRedisConnected = false;
          this.logger.warn(
            `Could not connect to Redis: ${err.message}. Using in-memory fallback.`,
          );
        });
      }
    } catch (e: any) {
      this.isRedisConnected = false;
      this.logger.warn(`Redis init exception: ${e?.message}`);
    }
  }

  setLimitOverride(tenantId: string, limit: number) {
    this.limitOverrides.set(tenantId, limit);
  }

  clearLimitOverride(tenantId: string) {
    this.limitOverrides.delete(tenantId);
  }

  async resetBucket(tenantId: string): Promise<void> {
    this.inMemoryBuckets.delete(tenantId);
    if (this.isRedisConnected && this.redisClient) {
      try {
        await this.redisClient.del(`ratelimit:bucket:${tenantId}`);
      } catch {
        // Ignore Redis reset errors
      }
    }
  }

  async getTenantLimit(tenantId: string): Promise<number> {
    if (this.limitOverrides.has(tenantId)) {
      return this.limitOverrides.get(tenantId)!;
    }

    if (!tenantId || tenantId === 'anonymous') {
      return this.DEFAULT_LIMIT;
    }

    const now = Date.now();
    const cached = this.tierCache.get(tenantId);
    if (cached && cached.expiresAt > now) {
      return this.PLAN_LIMITS[cached.tier] ?? this.DEFAULT_LIMIT;
    }

    try {
      const subscription = await this.prisma.subscription.findFirst({
        where: { tenantId, status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
      });

      const tier = subscription?.tier || SubscriptionTier.STARTER;
      this.tierCache.set(tenantId, { tier, expiresAt: now + 60000 });
      return this.PLAN_LIMITS[tier] ?? this.DEFAULT_LIMIT;
    } catch {
      return this.DEFAULT_LIMIT;
    }
  }

  async consume(
    tenantId: string,
    customLimit?: number,
  ): Promise<RateLimitResult> {
    const limit = customLimit ?? (await this.getTenantLimit(tenantId));
    const refillRate = limit / 60000; // tokens per ms
    const now = Date.now();

    if (this.isRedisConnected && this.redisClient) {
      try {
        return await this.consumeRedis(tenantId, limit, refillRate, now);
      } catch (err: any) {
        this.logger.warn(
          `Redis token bucket error: ${err.message}. Falling back to in-memory store.`,
        );
      }
    }

    return this.consumeMemory(tenantId, limit, refillRate, now);
  }

  private consumeMemory(
    tenantId: string,
    capacity: number,
    refillRate: number,
    now: number,
  ): RateLimitResult {
    let bucket = this.inMemoryBuckets.get(tenantId);

    if (!bucket || bucket.capacity !== capacity) {
      bucket = {
        tokens: capacity,
        lastRefill: now,
        capacity,
      };
    } else {
      const delta = Math.max(0, now - bucket.lastRefill);
      bucket.tokens = Math.min(capacity, bucket.tokens + delta * refillRate);
      bucket.lastRefill = now;
    }

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      this.inMemoryBuckets.set(tenantId, bucket);
      const remaining = Math.floor(bucket.tokens);
      const isApproachingLimit = remaining <= Math.floor(capacity * 0.2);

      return {
        allowed: true,
        limit: capacity,
        remaining,
        isApproachingLimit,
      };
    } else {
      this.inMemoryBuckets.set(tenantId, bucket);
      const needed = 1 - bucket.tokens;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil(needed / refillRate / 1000),
      );

      return {
        allowed: false,
        limit: capacity,
        remaining: 0,
        retryAfterSeconds,
        isApproachingLimit: true,
      };
    }
  }

  private async consumeRedis(
    tenantId: string,
    capacity: number,
    refillRate: number,
    now: number,
  ): Promise<RateLimitResult> {
    const key = `ratelimit:bucket:${tenantId}`;
    const ttlSeconds = 120;

    const luaScript = `
      local key = KEYS[1]
      local capacity = tonumber(ARGV[1])
      local refillRate = tonumber(ARGV[2])
      local now = tonumber(ARGV[3])
      local ttl = tonumber(ARGV[4])

      local data = redis.call('HMGET', key, 'tokens', 'lastRefill')
      local tokens = tonumber(data[1])
      local lastRefill = tonumber(data[2])

      if not tokens or not lastRefill then
        tokens = capacity
        lastRefill = now
      else
        local delta = math.max(0, now - lastRefill)
        tokens = math.min(capacity, tokens + (delta * refillRate))
        lastRefill = now
      end

      local allowed = 0
      local retryAfter = 0

      if tokens >= 1 then
        tokens = tokens - 1
        allowed = 1
      else
        local needed = 1 - tokens
        retryAfter = math.ceil((needed / refillRate) / 1000)
        if retryAfter < 1 then retryAfter = 1 end
      end

      redis.call('HMSET', key, 'tokens', tostring(tokens), 'lastRefill', tostring(lastRefill))
      redis.call('EXPIRE', key, ttl)

      return { allowed, tostring(tokens), retryAfter }
    `;

    const result = (await this.redisClient!.eval(
      luaScript,
      1,
      key,
      capacity.toString(),
      refillRate.toString(),
      now.toString(),
      ttlSeconds.toString(),
    )) as [number, string, number];

    const allowed = result[0] === 1;
    const tokens = parseFloat(result[1]);
    const retryAfter = result[2];

    const remaining = Math.max(0, Math.floor(tokens));
    const isApproachingLimit = remaining <= Math.floor(capacity * 0.2);

    return {
      allowed,
      limit: capacity,
      remaining: allowed ? remaining : 0,
      retryAfterSeconds: allowed ? undefined : retryAfter,
      isApproachingLimit,
    };
  }

  async checkRedisHealth(): Promise<{
    status: 'UP' | 'DEGRADED';
    latencyMs?: number;
    mode: 'redis' | 'in-memory';
    message?: string;
  }> {
    if (this.redisClient && this.isRedisConnected) {
      try {
        const start = Date.now();
        await this.redisClient.ping();
        return {
          status: 'UP',
          latencyMs: Date.now() - start,
          mode: 'redis',
        };
      } catch (err: any) {
        return {
          status: 'DEGRADED',
          mode: 'redis',
          message: `Redis ping failed: ${err.message}`,
        };
      }
    }

    return {
      status: 'UP',
      mode: 'in-memory',
      message: 'Running in in-memory token bucket fallback mode',
    };
  }
}
