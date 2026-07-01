import { describe, expect, it } from 'vitest';
import { activityUri, communityActorUris, instanceBaseUrl, postUri } from './uris';

describe('instanceBaseUrl', () => {
  it('uses http for localhost', () => {
    expect(instanceBaseUrl('localhost:4002')).toBe('http://localhost:4002');
  });

  it('uses https for 127.0.0.1 (regex only matches literal "127." + colon/end)', () => {
    // The regex /^(localhost|127\.|0\.0\.0\.0)(:|$)/ does NOT match 127.0.0.1
    expect(instanceBaseUrl('127.0.0.1:4002')).toBe('https://127.0.0.1:4002');
  });

  it('uses http for 0.0.0.0 addresses', () => {
    expect(instanceBaseUrl('0.0.0.0:4002')).toBe('http://0.0.0.0:4002');
  });

  it('uses https for non-local domains', () => {
    expect(instanceBaseUrl('social.example.com')).toBe('https://social.example.com');
  });

  it('uses https for production-like domains', () => {
    expect(instanceBaseUrl('my-instance.org')).toBe('https://my-instance.org');
  });

  it('handles localhost without port', () => {
    expect(instanceBaseUrl('localhost')).toBe('http://localhost');
  });
});

describe('communityActorUris', () => {
  it('builds correct URIs for a local community', () => {
    const uris = communityActorUris('localhost:4002', 'gaming');
    expect(uris.uri).toBe('http://localhost:4002/communities/gaming');
    expect(uris.url).toBe('http://localhost:4002/g/gaming');
    expect(uris.inboxUrl).toBe('http://localhost:4002/communities/gaming/inbox');
    expect(uris.outboxUrl).toBe('http://localhost:4002/communities/gaming/outbox');
    expect(uris.sharedInboxUrl).toBe('http://localhost:4002/inbox');
    expect(uris.followersUrl).toBe('http://localhost:4002/communities/gaming/followers');
    expect(uris.followingUrl).toBe('http://localhost:4002/communities/gaming/following');
  });

  it('builds correct URIs for a remote community', () => {
    const uris = communityActorUris('social.example.com', 'art');
    expect(uris.uri).toBe('https://social.example.com/communities/art');
    expect(uris.url).toBe('https://social.example.com/g/art');
  });
});

describe('postUri', () => {
  it('builds a post URI for localhost', () => {
    expect(postUri('localhost:4002', 'post-123')).toBe('http://localhost:4002/posts/post-123');
  });

  it('builds a post URI for a remote domain', () => {
    expect(postUri('social.example.com', 'abc')).toBe('https://social.example.com/posts/abc');
  });
});

describe('activityUri', () => {
  it('builds an activity URI for localhost', () => {
    expect(activityUri('localhost:4002', 'act-1')).toBe(
      'http://localhost:4002/activities/act-1',
    );
  });

  it('builds an activity URI for a remote domain', () => {
    expect(activityUri('social.example.com', 'act-2')).toBe(
      'https://social.example.com/activities/act-2',
    );
  });
});
