import { describe, expect, it } from 'vitest';
import {
  serializeActor,
  serializeChannel,
  serializeChatMessage,
  serializeDmMessage,
  serializeDmThread,
  serializeMedia,
  serializeNotification,
  serializePost,
  serializeRole,
} from './serializers';

const ACTOR = {
  id: 'actor-1',
  type: 'Person' as const,
  username: 'alice',
  host: 'localhost:4002',
  uri: 'http://localhost:4002/users/alice',
  url: 'http://localhost:4002/@alice',
  displayName: 'Alice',
  summary: 'Hello world',
  avatarUrl: null,
  headerUrl: null,
  isBot: false,
  manuallyApprovesFollowers: false,
  followersCount: 10,
  followingCount: 5,
  postsCount: 42,
  createdAt: new Date('2024-01-01'),
  // Extra fields from the schema that serializeActor doesn't expose
  accountId: 'account-1',
  privateKeyPem: null,
  publicKeyPem: null,
  inboxUrl: 'http://localhost:4002/users/alice/inbox',
  outboxUrl: 'http://localhost:4002/users/alice/outbox',
  sharedInboxUrl: 'http://localhost:4002/inbox',
  followersUrl: 'http://localhost:4002/users/alice/followers',
  followingUrl: 'http://localhost:4002/users/alice/following',
} as never;

const CHANNEL = {
  id: 'channel-1',
  type: 'text' as const,
  slug: 'general',
  name: 'General',
  topic: 'Welcome',
  position: 0,
  isDefault: true,
  communityId: 'comm-1',
  createdAt: new Date('2024-01-01'),
} as never;

describe('serializeActor', () => {
  it('returns the expected public fields', () => {
    const result = serializeActor(ACTOR);
    expect(result).toEqual({
      id: 'actor-1',
      type: 'Person',
      username: 'alice',
      host: 'localhost:4002',
      handle: '@alice@localhost:4002',
      uri: 'http://localhost:4002/users/alice',
      url: 'http://localhost:4002/@alice',
      displayName: 'Alice',
      summary: 'Hello world',
      avatarUrl: null,
      headerUrl: null,
      isBot: false,
      manuallyApprovesFollowers: false,
      followersCount: 10,
      followingCount: 5,
      postsCount: 42,
      createdAt: new Date('2024-01-01'),
    });
  });

  it('does not expose private fields', () => {
    const result = serializeActor(ACTOR);
    expect(result).not.toHaveProperty('privateKeyPem');
    expect(result).not.toHaveProperty('accountId');
  });
});

describe('serializeChannel', () => {
  it('returns the expected fields', () => {
    const result = serializeChannel(CHANNEL);
    expect(result).toEqual({
      id: 'channel-1',
      type: 'text',
      slug: 'general',
      name: 'General',
      topic: 'Welcome',
      position: 0,
      isDefault: true,
    });
  });

  it('does not expose communityId', () => {
    const result = serializeChannel(CHANNEL);
    expect(result).not.toHaveProperty('communityId');
  });
});

describe('serializeRole', () => {
  it('serializes a role correctly', () => {
    const role = {
      id: 'role-1',
      name: 'Moderator',
      color: '#ff0000',
      position: 2,
      permissions: ['MANAGE_MESSAGES', 'KICK_MEMBERS'],
      isDefault: false,
      communityId: 'comm-1',
      createdAt: new Date(),
    } as never;
    const result = serializeRole(role);
    expect(result).toEqual({
      id: 'role-1',
      name: 'Moderator',
      color: '#ff0000',
      position: 2,
      permissions: ['MANAGE_MESSAGES', 'KICK_MEMBERS'],
      isDefault: false,
    });
  });
});

describe('serializeMedia', () => {
  it('serializes media attachment', () => {
    const media = {
      id: 'media-1',
      type: 'image',
      url: 'http://localhost:9000/bucket/img.png',
      previewUrl: null,
      mimeType: 'image/png',
      width: 800,
      height: 600,
      blurhash: null,
      altText: 'A photo',
      actorId: 'actor-1',
      createdAt: new Date(),
    } as never;
    const result = serializeMedia(media);
    expect(result).toEqual({
      id: 'media-1',
      type: 'image',
      url: 'http://localhost:9000/bucket/img.png',
      previewUrl: null,
      mimeType: 'image/png',
      width: 800,
      height: 600,
      blurhash: null,
      altText: 'A photo',
    });
  });
});

describe('serializePost', () => {
  const POST = {
    id: 'post-1',
    type: 'Note',
    uri: 'http://localhost:4002/posts/post-1',
    url: null,
    contentSource: '# Hello',
    contentHtml: '<h1>Hello</h1>',
    contentFormat: 'markdown',
    title: null,
    summary: null,
    sensitive: false,
    visibility: 'public',
    language: 'en',
    inReplyToId: null,
    replyCount: 0,
    reactionCount: 3,
    repostCount: 1,
    repostOfId: null,
    createdAt: new Date('2024-01-01'),
    editedAt: null,
    pinnedAt: null,
    actorId: 'actor-1',
    communityId: null,
    channelId: null,
    deletedAt: null,
  } as never;

  it('serializes a basic post', () => {
    const result = serializePost(POST, ACTOR);
    expect(result.id).toBe('post-1');
    expect(result.contentSource).toBe('# Hello');
    expect(result.author.username).toBe('alice');
    expect(result.reacted).toBe(false);
    expect(result.reactions).toEqual([]);
    expect(result.media).toEqual([]);
    expect(result.community).toBe(null);
    expect(result.channel).toBe(null);
    expect(result.tags).toEqual([]);
  });

  it('includes tags when provided', () => {
    const result = serializePost(POST, ACTOR, { tags: ['hello', 'world'] });
    expect(result.tags).toEqual(['hello', 'world']);
  });

  it('includes reaction groups when provided', () => {
    const reactions = [
      { emoji: '👍', count: 3, me: true },
      { emoji: '❤️', count: 1, me: false },
    ];
    const result = serializePost(POST, ACTOR, { reactions });
    expect(result.reactions).toEqual(reactions);
    expect(result.reacted).toBe(true);
  });

  it('sets reacted=false when no reactions have me=true', () => {
    const reactions = [{ emoji: '👍', count: 3, me: false }];
    const result = serializePost(POST, ACTOR, { reactions });
    expect(result.reacted).toBe(false);
  });
});

describe('serializeChatMessage', () => {
  it('serializes a chat message', () => {
    const msg = {
      id: 'msg-1',
      channelId: 'channel-1',
      content: 'Hello chat',
      createdAt: new Date('2024-06-01'),
      editedAt: null,
      actorId: 'actor-1',
    } as never;
    const result = serializeChatMessage(msg, ACTOR);
    expect(result.id).toBe('msg-1');
    expect(result.content).toBe('Hello chat');
    expect(result.author.username).toBe('alice');
  });
});

describe('serializeDmMessage', () => {
  it('serializes a DM message', () => {
    const msg = {
      id: 'dm-msg-1',
      threadId: 'thread-1',
      content: 'Hi privately',
      createdAt: new Date('2024-06-01'),
      senderActorId: 'actor-1',
    } as never;
    const result = serializeDmMessage(msg, ACTOR);
    expect(result.id).toBe('dm-msg-1');
    expect(result.content).toBe('Hi privately');
    expect(result.author.username).toBe('alice');
  });
});

describe('serializeDmThread', () => {
  it('serializes a DM thread without last message', () => {
    const thread = {
      id: 'thread-1',
      pairKey: 'a|b',
      lastMessageAt: new Date('2024-06-01'),
      accountA: 'account-1',
      accountB: 'account-2',
      createdAt: new Date('2024-01-01'),
    } as never;
    const result = serializeDmThread(thread, ACTOR);
    expect(result.id).toBe('thread-1');
    expect(result.other.username).toBe('alice');
    expect(result.lastMessage).toBe(null);
  });

  it('serializes a DM thread with last message', () => {
    const thread = {
      id: 'thread-1',
      pairKey: 'a|b',
      lastMessageAt: new Date('2024-06-01'),
      accountA: 'account-1',
      accountB: 'account-2',
      createdAt: new Date('2024-01-01'),
    } as never;
    const lastMsg = {
      id: 'dm-msg-1',
      threadId: 'thread-1',
      content: 'Last message',
      createdAt: new Date('2024-06-01T12:00:00Z'),
      senderActorId: 'actor-1',
    } as never;
    const result = serializeDmThread(thread, ACTOR, lastMsg);
    expect(result.lastMessage).toEqual({
      content: 'Last message',
      createdAt: new Date('2024-06-01T12:00:00Z'),
    });
  });
});

describe('serializeNotification', () => {
  it('serializes without actor/post', () => {
    const notif = {
      id: 'notif-1',
      type: 'follow',
      data: {},
      readAt: null,
      createdAt: new Date('2024-06-01'),
      accountId: 'account-1',
      actorId: null,
      postId: null,
    } as never;
    const result = serializeNotification(notif);
    expect(result.id).toBe('notif-1');
    expect(result.type).toBe('follow');
    expect(result.actor).toBe(null);
    expect(result.post).toBe(null);
  });

  it('serializes with actor and post', () => {
    const notif = {
      id: 'notif-2',
      type: 'reaction',
      data: { emoji: '👍' },
      readAt: null,
      createdAt: new Date('2024-06-01'),
      accountId: 'account-1',
      actorId: 'actor-1',
      postId: 'post-1',
    } as never;
    const post = {
      id: 'post-1',
      title: 'My Post',
      summary: 'Summary',
      contentHtml: '<p>Content</p>',
    } as never;
    const result = serializeNotification(notif, ACTOR, post);
    expect(result.actor!.username).toBe('alice');
    expect(result.post!.id).toBe('post-1');
    expect(result.post!.title).toBe('My Post');
  });
});
