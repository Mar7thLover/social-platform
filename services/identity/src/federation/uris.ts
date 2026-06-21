/**
 * Canonical URI builders for local actors. Even in single-instance mode every
 * actor gets full ActivityPub addressing so Phase 4 federation needs no
 * backfill. Shared base helper picks http for localhost, https otherwise.
 */
export function instanceBaseUrl(domain: string): string {
  const isLocal = /^(localhost|127\.|0\.0\.0\.0)(:|$)/.test(domain);
  const proto = isLocal ? 'http' : 'https';
  return `${proto}://${domain}`;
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

export function actorUris(domain: string, username: string): ActorUris {
  const base = instanceBaseUrl(domain);
  const uri = `${base}/users/${username}`;
  return {
    uri,
    url: `${base}/@${username}`,
    inboxUrl: `${uri}/inbox`,
    outboxUrl: `${uri}/outbox`,
    sharedInboxUrl: `${base}/inbox`,
    followersUrl: `${uri}/followers`,
    followingUrl: `${uri}/following`,
  };
}
