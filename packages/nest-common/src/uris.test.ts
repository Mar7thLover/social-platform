import { describe, expect, it } from 'vitest';
import { activityUri, actorUris, communityActorUris, instanceBaseUrl, postUri } from './uris';

describe('instanceBaseUrl', () => {
  it('uses http for localhost', () => {
    expect(instanceBaseUrl('localhost:4001')).toBe('http://localhost:4001');
  });

  it('uses https for non-local domains', () => {
    expect(instanceBaseUrl('social.example.com')).toBe('https://social.example.com');
  });
});

describe('actorUris', () => {
  it('builds user actor URIs', () => {
    const uris = actorUris('localhost:4001', 'alice');
    expect(uris.uri).toBe('http://localhost:4001/users/alice');
    expect(uris.url).toBe('http://localhost:4001/@alice');
    expect(uris.inboxUrl).toBe('http://localhost:4001/users/alice/inbox');
    expect(uris.sharedInboxUrl).toBe('http://localhost:4001/inbox');
  });
});

describe('communityActorUris', () => {
  it('builds community actor URIs', () => {
    const uris = communityActorUris('social.example.com', 'dev');
    expect(uris.uri).toBe('https://social.example.com/communities/dev');
    expect(uris.url).toBe('https://social.example.com/g/dev');
  });
});

describe('postUri', () => {
  it('builds a canonical post URI', () => {
    expect(postUri('localhost:4002', 'abc-123')).toBe('http://localhost:4002/posts/abc-123');
  });
});

describe('activityUri', () => {
  it('builds a canonical activity URI', () => {
    expect(activityUri('social.example.com', 'xyz')).toBe(
      'https://social.example.com/activities/xyz',
    );
  });
});
