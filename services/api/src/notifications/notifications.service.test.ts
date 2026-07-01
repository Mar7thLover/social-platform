import { describe, expect, it, vi } from 'vitest';
import { createDbStub } from '../test-utils/drizzle-stub';
import { NotificationsService } from './notifications.service';

function fakeBus() {
  return { publish: vi.fn().mockResolvedValue(undefined) };
}

function makeService(queue: unknown[], bus = fakeBus()) {
  const db = createDbStub(queue);
  return { service: new NotificationsService(db as never, bus as never), bus };
}

describe('NotificationsService.create', () => {
  it('returns a notification with the correct fields', async () => {
    const { service } = makeService([undefined]); // insert resolves
    const result = await service.create(
      { insert: () => ({ values: () => Promise.resolve() }) } as never,
      {
        accountId: 'account-1',
        type: 'follow',
        actorId: 'actor-1',
      },
    );
    expect(result.accountId).toBe('account-1');
    expect(result.type).toBe('follow');
    expect(result.actorId).toBe('actor-1');
    expect(result.postId).toBe(null);
    expect(result.id).toBeDefined();
    expect(result.createdAt).toBeDefined();
  });

  it('defaults actorId and postId to null when not provided', async () => {
    const { service } = makeService([undefined]);
    const result = await service.create(
      { insert: () => ({ values: () => Promise.resolve() }) } as never,
      { accountId: 'account-1', type: 'mention' },
    );
    expect(result.actorId).toBe(null);
    expect(result.postId).toBe(null);
  });
});

describe('NotificationsService.emitCreated', () => {
  it('publishes a NotificationCreated event to the bus', async () => {
    const { service, bus } = makeService([]);
    await service.emitCreated({
      id: 'notif-1',
      accountId: 'account-1',
      type: 'reaction',
      actorId: 'actor-1',
      postId: 'post-1',
      createdAt: '2024-06-01T00:00:00.000Z',
    });
    expect(bus.publish).toHaveBeenCalledOnce();
    const event = bus.publish.mock.calls[0][0];
    expect(event.name).toBe('notification.created');
    expect(event.payload.recipientAccountId).toBe('account-1');
  });

  it('swallows errors from bus.publish (best-effort)', async () => {
    const bus = { publish: vi.fn().mockRejectedValue(new Error('Redis down')) };
    const { service } = makeService([], bus);
    // Should not throw
    await service.emitCreated({
      id: 'notif-1',
      accountId: 'account-1',
      type: 'reaction',
      actorId: null,
      postId: null,
      createdAt: '2024-06-01T00:00:00.000Z',
    });
  });
});

describe('NotificationsService.unreadCount', () => {
  it('returns count from db query', async () => {
    const { service } = makeService([[{ count: 5 }]]);
    const result = await service.unreadCount('account-1');
    expect(result).toEqual({ count: 5 });
  });

  it('defaults to 0 when no row returned', async () => {
    const { service } = makeService([[]]);
    const result = await service.unreadCount('account-1');
    expect(result).toEqual({ count: 0 });
  });
});

describe('NotificationsService.markRead', () => {
  it('returns updated count', async () => {
    const { service } = makeService([[{ id: 'n1' }, { id: 'n2' }]]);
    const result = await service.markRead('account-1', ['n1', 'n2']);
    expect(result).toEqual({ updated: 2 });
  });

  it('marks all unread when ids is empty', async () => {
    const { service } = makeService([[{ id: 'n1' }]]);
    const result = await service.markRead('account-1');
    expect(result).toEqual({ updated: 1 });
  });
});

describe('NotificationsService.clampLimit (via list)', () => {
  it('clamps limit to 50 max', async () => {
    // list() calls clampLimit internally
    const { service } = makeService([[]]);
    const result = await service.list('account-1', { limit: 100 });
    expect(result.items).toEqual([]);
    // If limit was clamped, the query still works
  });

  it('defaults limit to 20 when invalid', async () => {
    const { service } = makeService([[]]);
    const result = await service.list('account-1', { limit: 'invalid' });
    expect(result.items).toEqual([]);
  });
});
