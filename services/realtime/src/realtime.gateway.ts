import { Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { createSubscriber, type Subscriber } from '@social/bus';
import { DOMAIN_EVENTS, type DomainEvent } from '@social/types';
import type { Server, Socket } from 'socket.io';

/** Mirrors the access-token shape minted by the identity service. */
interface JwtPayload {
  sub: string; // account id
  actorId: string;
  role: string;
}

interface NotificationCreatedPayload {
  recipientAccountId: string;
  notification: unknown;
}

interface PostCreatedPayload {
  post: unknown;
  communityId: string | null;
  channelId: string | null;
}

interface ChatMessagePayload {
  channelId: string;
  communityId: string;
  message: unknown;
}

interface DmMessagePayload {
  threadId: string;
  message: unknown;
  participantAccountIds: string[];
}

function accountRoom(accountId: string): string {
  return `account:${accountId}`;
}

function communityRoom(communityId: string): string {
  return `community:${communityId}`;
}

function channelRoom(channelId: string): string {
  return `channel:${channelId}`;
}

// CORS is configured dynamically via `ConfiguredIoAdapter` in main.ts (it needs
// `ConfigService`, which isn't available yet when this decorator evaluates).
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy {
  private readonly logger = new Logger('RealtimeGateway');
  private subscriber?: Subscriber;

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async afterInit(): Promise<void> {
    this.subscriber = createSubscriber(this.config.getOrThrow<string>('REDIS_URL'));
    await this.subscriber.start((event) => this.dispatch(event));
    this.logger.log('subscribed to domain events');
  }

  async onModuleDestroy(): Promise<void> {
    await this.subscriber?.close();
  }

  /** Authenticate the handshake; reject sockets without a valid access token. */
  async handleConnection(client: Socket): Promise<void> {
    const token =
      (client.handshake.auth?.token as string | undefined) ??
      (client.handshake.query?.token as string | undefined);
    if (!token) {
      client.disconnect(true);
      return;
    }
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
      await client.join(accountRoom(payload.sub));
      client.emit('ready', { accountId: payload.sub });
    } catch {
      client.disconnect(true);
    }
  }

  /** Client opts into live updates for a community it is viewing. */
  @SubscribeMessage('subscribe:community')
  async subscribeCommunity(
    @ConnectedSocket() client: Socket,
    @MessageBody() communityId: string,
  ): Promise<{ ok: boolean }> {
    if (typeof communityId === 'string' && communityId) {
      await client.join(communityRoom(communityId));
    }
    return { ok: true };
  }

  @SubscribeMessage('unsubscribe:community')
  async unsubscribeCommunity(
    @ConnectedSocket() client: Socket,
    @MessageBody() communityId: string,
  ): Promise<{ ok: boolean }> {
    if (typeof communityId === 'string' && communityId) {
      await client.leave(communityRoom(communityId));
    }
    return { ok: true };
  }

  /** Client opts into a chat channel it has open. */
  @SubscribeMessage('subscribe:channel')
  async subscribeChannel(
    @ConnectedSocket() client: Socket,
    @MessageBody() channelId: string,
  ): Promise<{ ok: boolean }> {
    if (typeof channelId === 'string' && channelId) {
      await client.join(channelRoom(channelId));
    }
    return { ok: true };
  }

  @SubscribeMessage('unsubscribe:channel')
  async unsubscribeChannel(
    @ConnectedSocket() client: Socket,
    @MessageBody() channelId: string,
  ): Promise<{ ok: boolean }> {
    if (typeof channelId === 'string' && channelId) {
      await client.leave(channelRoom(channelId));
    }
    return { ok: true };
  }

  /** Route a domain event to the relevant room(s). */
  private dispatch(event: DomainEvent): void {
    if (event.name === DOMAIN_EVENTS.NotificationCreated) {
      const payload = event.payload as NotificationCreatedPayload;
      if (payload?.recipientAccountId) {
        this.server
          .to(accountRoom(payload.recipientAccountId))
          .emit('notification', payload.notification);
      }
    } else if (event.name === DOMAIN_EVENTS.PostCreated) {
      const payload = event.payload as PostCreatedPayload;
      const target = payload.communityId ? communityRoom(payload.communityId) : 'public';
      this.server.to(target).emit('post', payload.post);
    } else if (event.name === DOMAIN_EVENTS.ChatMessageCreated) {
      const payload = event.payload as ChatMessagePayload;
      if (payload?.channelId) {
        this.server.to(channelRoom(payload.channelId)).emit('chat:message', payload.message);
      }
    } else if (event.name === DOMAIN_EVENTS.DmMessageCreated) {
      const payload = event.payload as DmMessagePayload;
      for (const accountId of payload.participantAccountIds ?? []) {
        this.server.to(accountRoom(accountId)).emit('dm:message', payload.message);
      }
    }
  }
}
