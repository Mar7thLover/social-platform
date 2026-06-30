import { describe, expect, it, vi } from 'vitest';

const pingMock = vi.fn();
const publishMock = vi.fn();
const subscribeMock = vi.fn();
const quitMock = vi.fn();
const onMock = vi.fn();

vi.mock('ioredis', () => ({
  default: vi.fn().mockImplementation(function FakeRedis() {
    return {
      ping: pingMock,
      publish: publishMock,
      subscribe: subscribeMock,
      quit: quitMock,
      on: onMock,
    };
  }),
}));

const { createPublisher, createRedisPing } = await import('./index');

describe('createPublisher().ping', () => {
  it('returns true when Redis responds PONG', async () => {
    pingMock.mockResolvedValueOnce('PONG');
    const publisher = createPublisher('redis://localhost:6379');
    await expect(publisher.ping()).resolves.toBe(true);
  });

  it('returns false when Redis responds with anything else', async () => {
    pingMock.mockResolvedValueOnce('WAT');
    const publisher = createPublisher('redis://localhost:6379');
    await expect(publisher.ping()).resolves.toBe(false);
  });

  it('returns false (never throws) when the ping call rejects', async () => {
    pingMock.mockRejectedValueOnce(new Error('connection lost'));
    const publisher = createPublisher('redis://localhost:6379');
    await expect(publisher.ping()).resolves.toBe(false);
  });
});

describe('createRedisPing', () => {
  it('returns true when Redis responds PONG', async () => {
    pingMock.mockResolvedValueOnce('PONG');
    const prober = createRedisPing('redis://localhost:6379');
    await expect(prober.ping()).resolves.toBe(true);
  });

  it('returns false (never throws) when the ping call rejects', async () => {
    pingMock.mockRejectedValueOnce(new Error('connection lost'));
    const prober = createRedisPing('redis://localhost:6379');
    await expect(prober.ping()).resolves.toBe(false);
  });

  it('returns false instead of hanging forever when ping never resolves', async () => {
    // Simulates `maxRetriesPerRequest: null` queueing the command indefinitely
    // while Redis is unreachable — ping() must still fail fast for health checks.
    pingMock.mockImplementationOnce(() => new Promise(() => {}));
    const prober = createRedisPing('redis://localhost:6379');
    await expect(prober.ping()).resolves.toBe(false);
  }, 3000);
});
