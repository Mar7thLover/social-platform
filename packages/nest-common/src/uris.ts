/**
 * Canonical ActivityPub URI builders. Local objects get full addressing now so
 * Phase 4 federation needs no backfill.
 */
export function instanceBaseUrl(domain: string): string {
  const isLocal = /^(localhost|127\.|0\.0\.0\.0)(:|$)/.test(domain);
  return `${isLocal ? 'http' : 'https'}://${domain}`;
}

export interface ActorUris {
  uri: string;
  url: string;
  inboxUrl: string;
  outboxUrl: string;
  sharedInboxUrl: string;
  followersUrl: string;
  followingUrl: string;
}

function buildActorUris(base: string, path: string, handlePath: string): ActorUris {
  const uri = `${base}/${path}`;
  return {
    uri,
    url: `${base}/${handlePath}`,
    inboxUrl: `${uri}/inbox`,
    outboxUrl: `${uri}/outbox`,
    sharedInboxUrl: `${base}/inbox`,
    followersUrl: `${uri}/followers`,
    followingUrl: `${uri}/following`,
  };
}

/** A user/person actor lives under /users/{username}. */
export function actorUris(domain: string, username: string): ActorUris {
  return buildActorUris(instanceBaseUrl(domain), `users/${username}`, `@${username}`);
}

/** A community ("Server"/Group) actor lives under /communities/{slug}. */
export function communityActorUris(domain: string, slug: string): ActorUris {
  return buildActorUris(instanceBaseUrl(domain), `communities/${slug}`, `g/${slug}`);
}

/** A post's canonical object id. */
export function postUri(domain: string, id: string): string {
  return `${instanceBaseUrl(domain)}/posts/${id}`;
}

/** An activity's canonical id. */
export function activityUri(domain: string, id: string): string {
  return `${instanceBaseUrl(domain)}/activities/${id}`;
}
