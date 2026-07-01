import { describe, expect, it } from 'vitest';
import { actorUris, instanceBaseUrl } from './uris';

describe('instanceBaseUrl', () => {
  it('uses http for localhost with port', () => {
    expect(instanceBaseUrl('localhost:4001')).toBe('http://localhost:4001');
  });

  it('uses http for localhost without port', () => {
    expect(instanceBaseUrl('localhost')).toBe('http://localhost');
  });

  it('uses https for 127.0.0.1 (regex only matches literal "127." + colon/end)', () => {
    // The regex /^(localhost|127\.|0\.0\.0\.0)(:|$)/ does NOT match 127.0.0.1
    expect(instanceBaseUrl('127.0.0.1:4001')).toBe('https://127.0.0.1:4001');
  });

  it('uses http for 0.0.0.0', () => {
    expect(instanceBaseUrl('0.0.0.0:4001')).toBe('http://0.0.0.0:4001');
  });

  it('uses https for production domains', () => {
    expect(instanceBaseUrl('social.example.com')).toBe('https://social.example.com');
  });

  it('uses https for domains with port', () => {
    expect(instanceBaseUrl('instance.org:443')).toBe('https://instance.org:443');
  });
});

describe('actorUris', () => {
  it('builds all URIs for a local actor', () => {
    const uris = actorUris('localhost:4001', 'alice');
    expect(uris.uri).toBe('http://localhost:4001/users/alice');
    expect(uris.url).toBe('http://localhost:4001/@alice');
    expect(uris.inboxUrl).toBe('http://localhost:4001/users/alice/inbox');
    expect(uris.outboxUrl).toBe('http://localhost:4001/users/alice/outbox');
    expect(uris.sharedInboxUrl).toBe('http://localhost:4001/inbox');
    expect(uris.followersUrl).toBe('http://localhost:4001/users/alice/followers');
    expect(uris.followingUrl).toBe('http://localhost:4001/users/alice/following');
  });

  it('uses https for production actors', () => {
    const uris = actorUris('social.example.com', 'bob');
    expect(uris.uri).toBe('https://social.example.com/users/bob');
    expect(uris.url).toBe('https://social.example.com/@bob');
    expect(uris.inboxUrl).toBe('https://social.example.com/users/bob/inbox');
    expect(uris.outboxUrl).toBe('https://social.example.com/users/bob/outbox');
    expect(uris.sharedInboxUrl).toBe('https://social.example.com/inbox');
    expect(uris.followersUrl).toBe('https://social.example.com/users/bob/followers');
    expect(uris.followingUrl).toBe('https://social.example.com/users/bob/following');
  });
});
