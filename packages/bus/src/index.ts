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

function connect(redisUrl: string): Redis {
  const client = new Redis(redisUrl, { maxRetriesPerRequest: null });
  // ioredis Redis is an EventEmitter — an unhandled 'error' would crash the
  // process, so always absorb connection errors (the bus is best-effort).
  client.on('error', () => {
    /* swallow — reconnection is automatic */
  });
  return client;
}

export interface Publisher {
  publish(event: DomainEvent): Promise<void>;
  close(): Promise<void>;
}

export function createPublisher(redisUrl: string): Publisher {
  const redis = connect(redisUrl);
  return {
    async publish(event) {
      await redis.publish(DOMAIN_EVENTS_CHANNEL, JSON.stringify(event));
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
  const redis = connect(redisUrl);
  return {
    async start(handler) {
      redis.on('message', (_channel, payload) => {
        try {
          handler(JSON.parse(payload) as DomainEvent);
        } catch {
          /* ignore malformed payloads */
        }
      });
      await redis.subscribe(DOMAIN_EVENTS_CHANNEL);
    },
    async close() {
      await redis.quit();
    },
  };
}
