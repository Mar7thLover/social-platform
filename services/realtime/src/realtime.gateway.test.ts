import { describe, expect, it, vi } from 'vitest';
import { DOMAIN_EVENTS } from '@social/types';
import { RealtimeGateway } from './realtime.gateway';

function fakeSocket(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    handshake: { auth: {}, query: {} },
    join: vi.fn().mockResolvedValue(undefined),
    leave: vi.fn().mockResolvedValue(undefined),
    emit: vi.fn(),
    disconnect: vi.fn(),
    ...overrides,
  };
}

function fakeServer() {
  const emit = vi.fn();
  const to = vi.fn().mockReturnValue({ emit });
  return { to, emit };
}

function makeGateway() {
  const jwt = {
    verifyAsync: vi.fn().mockResolvedValue({
      sub: 'account-1',
      actorId: 'actor-1',
      role: 'user',
    }),
  };
  const config = {
    getOrThrow: vi.fn().mockReturnValue('test-secret'),
  };
  const gateway = new RealtimeGateway(jwt as never, config as never);
  const server = fakeServer();
  (gateway as unknown as { server: unknown }).server = server;
  return { gateway, jwt, config, server };
}

describe('RealtimeGateway.handleConnection', () => {
  it('authenticates a client with a valid token in handshake.auth', async () => {
    const { gateway, jwt } = makeGateway();
    const client = fakeSocket({
      handshake: { auth: { token: 'valid-token' }, query: {} },
    });
    await gateway.handleConnection(client as never);
    expect(jwt.verifyAsync).toHaveBeenCalledWith('valid-token', { secret: 'test-secret' });
    expect(client.join).toHaveBeenCalledWith('account:account-1');
    expect(client.emit).toHaveBeenCalledWith('ready', { accountId: 'account-1' });
  });

  it('authenticates a client with token from query string', async () => {
    const { gateway, jwt } = makeGateway();
    const client = fakeSocket({
      handshake: { auth: {}, query: { token: 'query-token' } },
    });
    await gateway.handleConnection(client as never);
    expect(jwt.verifyAsync).toHaveBeenCalledWith('query-token', { secret: 'test-secret' });
  });

  it('disconnects client when no token is provided', async () => {
    const { gateway } = makeGateway();
    const client = fakeSocket();
    await gateway.handleConnection(client as never);
    expect(client.disconnect).toHaveBeenCalledWith(true);
    expect(client.join).not.toHaveBeenCalled();
  });

  it('disconnects client when JWT verification fails', async () => {
    const { gateway, jwt } = makeGateway();
    jwt.verifyAsync.mockRejectedValue(new Error('invalid token'));
    const client = fakeSocket({
      handshake: { auth: { token: 'bad-token' }, query: {} },
    });
    await gateway.handleConnection(client as never);
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });
});

describe('RealtimeGateway subscribe/unsubscribe', () => {
  it('subscribeCommunity joins the community room', async () => {
    const { gateway } = makeGateway();
    const client = fakeSocket();
    const result = await gateway.subscribeCommunity(client as never, 'comm-1');
    expect(client.join).toHaveBeenCalledWith('community:comm-1');
    expect(result).toEqual({ ok: true });
  });

  it('subscribeCommunity ignores empty communityId', async () => {
    const { gateway } = makeGateway();
    const client = fakeSocket();
    await gateway.subscribeCommunity(client as never, '');
    expect(client.join).not.toHaveBeenCalled();
  });

  it('unsubscribeCommunity leaves the community room', async () => {
    const { gateway } = makeGateway();
    const client = fakeSocket();
    const result = await gateway.unsubscribeCommunity(client as never, 'comm-1');
    expect(client.leave).toHaveBeenCalledWith('community:comm-1');
    expect(result).toEqual({ ok: true });
  });

  it('subscribeChannel joins the channel room', async () => {
    const { gateway } = makeGateway();
    const client = fakeSocket();
    const result = await gateway.subscribeChannel(client as never, 'chan-1');
    expect(client.join).toHaveBeenCalledWith('channel:chan-1');
    expect(result).toEqual({ ok: true });
  });

  it('subscribeChannel ignores empty channelId', async () => {
    const { gateway } = makeGateway();
    const client = fakeSocket();
    await gateway.subscribeChannel(client as never, '');
    expect(client.join).not.toHaveBeenCalled();
  });

  it('unsubscribeChannel leaves the channel room', async () => {
    const { gateway } = makeGateway();
    const client = fakeSocket();
    const result = await gateway.unsubscribeChannel(client as never, 'chan-1');
    expect(client.leave).toHaveBeenCalledWith('channel:chan-1');
    expect(result).toEqual({ ok: true });
  });
});

describe('RealtimeGateway.dispatch (private, invoked via afterInit subscriber)', () => {
  // We test dispatch indirectly by calling it via the prototype
  function callDispatch(gateway: RealtimeGateway, event: unknown) {
    // Access private method for testing
    (gateway as unknown as { dispatch: (e: unknown) => void }).dispatch(event);
  }

  it('dispatches notification.created to the recipient account room', () => {
    const { gateway, server } = makeGateway();
    callDispatch(gateway, {
      name: DOMAIN_EVENTS.NotificationCreated,
      id: 'evt-1',
      occurredAt: '2024-01-01T00:00:00Z',
      payload: {
        recipientAccountId: 'account-42',
        notification: { id: 'notif-1', type: 'follow' },
      },
    });
    expect(server.to).toHaveBeenCalledWith('account:account-42');
    expect(server.to('account:account-42').emit).toHaveBeenCalledWith('notification', {
      id: 'notif-1',
      type: 'follow',
    });
  });

  it('dispatches post.created to the community room', () => {
    const { gateway, server } = makeGateway();
    callDispatch(gateway, {
      name: DOMAIN_EVENTS.PostCreated,
      id: 'evt-2',
      occurredAt: '2024-01-01T00:00:00Z',
      payload: { post: { id: 'post-1' }, communityId: 'comm-1', channelId: null },
    });
    expect(server.to).toHaveBeenCalledWith('community:comm-1');
  });

  it('dispatches post.created to public room when no communityId', () => {
    const { gateway, server } = makeGateway();
    callDispatch(gateway, {
      name: DOMAIN_EVENTS.PostCreated,
      id: 'evt-3',
      occurredAt: '2024-01-01T00:00:00Z',
      payload: { post: { id: 'post-2' }, communityId: null, channelId: null },
    });
    expect(server.to).toHaveBeenCalledWith('public');
  });

  it('dispatches chat.message to the channel room', () => {
    const { gateway, server } = makeGateway();
    callDispatch(gateway, {
      name: DOMAIN_EVENTS.ChatMessageCreated,
      id: 'evt-4',
      occurredAt: '2024-01-01T00:00:00Z',
      payload: { channelId: 'chan-1', communityId: 'comm-1', message: { id: 'msg-1' } },
    });
    expect(server.to).toHaveBeenCalledWith('channel:chan-1');
  });

  it('dispatches dm.message to each participant account room', () => {
    const { gateway, server } = makeGateway();
    callDispatch(gateway, {
      name: DOMAIN_EVENTS.DmMessageCreated,
      id: 'evt-5',
      occurredAt: '2024-01-01T00:00:00Z',
      payload: {
        threadId: 'thread-1',
        message: { id: 'dm-1' },
        participantAccountIds: ['account-1', 'account-2'],
      },
    });
    expect(server.to).toHaveBeenCalledWith('account:account-1');
    expect(server.to).toHaveBeenCalledWith('account:account-2');
  });

  it('does nothing for notification with missing recipientAccountId', () => {
    const { gateway, server } = makeGateway();
    callDispatch(gateway, {
      name: DOMAIN_EVENTS.NotificationCreated,
      id: 'evt-6',
      occurredAt: '2024-01-01T00:00:00Z',
      payload: { recipientAccountId: '', notification: {} },
    });
    expect(server.to).not.toHaveBeenCalled();
  });
});
