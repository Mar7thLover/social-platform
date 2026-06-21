/**
 * Federated handle helpers. Local actors are still addressed as
 * `@username@local-domain` so the same identifier survives once federation lands.
 */
export interface FederatedHandle {
  username: string;
  domain: string;
}

export function formatHandle(username: string, domain: string): string {
  return `@${username}@${domain}`;
}

const HANDLE_RE = /^@?([a-zA-Z0-9_]{1,32})@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})$/;

export function parseHandle(input: string): FederatedHandle | null {
  const match = HANDLE_RE.exec(input.trim());
  if (!match) return null;
  return { username: match[1]!, domain: match[2]!.toLowerCase() };
}

/** A local username (no domain), e.g. for sign-up validation. */
const USERNAME_RE = /^[a-zA-Z0-9_]{1,32}$/;

export function isValidUsername(value: string): boolean {
  return USERNAME_RE.test(value);
}
