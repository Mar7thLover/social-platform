import Redis from 'ioredis';
import type { DomainEvent } from '@social/types';

/**
 * The event backbone. Domain services publish `DomainEvent`s here; consumers
 * (realtime gateway now, search/AI/notifications fan-out later) subscribe.
 *
 * Single Redis pub/sub channel for now — simple and good enough at this scale.
 * Sharding by event name or moving to Redis Streams / NATS is a later step and
 * does not change the public surface of this package.
 */
export const DOMAIN_EVENTS_CHANNEL = 'social:domain-events';

function connect(redisUrl: string, label?: string): Redis {
  const client = new Redis(redisUrl, { maxRetriesPerRequest: null });
  // ioredis Redis is an EventEmitter — an unhandled 'error' would crash the
  // process, so always absorb connection errors (the bus is best-effort).
  // We still log them so persistent failures surface in monitoring.
  client.on('error', (err: Error) => {
    console.warn(`[bus${label ? `:${label}` : ''}] Redis connection error: ${err.message}`);
  });
  return client;
}

const PING_TIMEOUT_MS = 1500;

/**
 * `maxRetriesPerRequest: null` (above) makes ioredis queue commands
 * indefinitely while disconnected instead of rejecting — great for the
 * pub/sub use case (never drop an event), but it means a bare `redis.ping()`
 * would hang forever during an outage instead of failing fast. Health checks
 * need the opposite: fail quickly so the caller can report "unhealthy".
 */
async function pingWithTimeout(redis: Redis): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      redis.ping(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('ping timed out')), PING_TIMEOUT_MS);
      }),
    ]);
    return result === 'PONG';
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export interface Publisher {
  publish(event: DomainEvent): Promise<void>;
  /** Liveness probe for health checks — true iff Redis responds to PING. */
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

export function createPublisher(redisUrl: string): Publisher {
  const redis = connect(redisUrl, 'pub');
  return {
    async publish(event) {
      await redis.publish(DOMAIN_EVENTS_CHANNEL, JSON.stringify(event));
    },
    async ping() {
      return pingWithTimeout(redis);
    },
    async close() {
      await redis.quit();
    },
  };
}

export interface Subscriber {
  start(handler: (event: DomainEvent) => void): Promise<void>;
  close(): Promise<void>;
}

export function createSubscriber(redisUrl: string): Subscriber {
  const redis = connect(redisUrl, 'sub');
  return {
    async start(handler) {
      redis.on('message', (_channel, payload) => {
        try {
          handler(JSON.parse(payload) as DomainEvent);
        } catch (err) {
          console.warn(
            `[bus:sub] failed to parse domain event: ${(err as Error).message}`,
          );
        }
      });
      await redis.subscribe(DOMAIN_EVENTS_CHANNEL);
    },
    async close() {
      await redis.quit();
    },
  };
}

/**
 * Stand-alone Redis liveness probe for services that only subscribe (and
 * therefore don't hold a `Publisher`) — e.g. the realtime gateway's health
 * endpoint. Opens its own lightweight connection, independent of any
 * publish/subscribe channel.
 */
export function createRedisPing(redisUrl: string): {
  ping(): Promise<boolean>;
  close(): Promise<void>;
} {
  const redis = connect(redisUrl, 'ping');
  return {
    async ping() {
      return pingWithTimeout(redis);
    },
    async close() {
      await redis.quit();
    },
  };
}
