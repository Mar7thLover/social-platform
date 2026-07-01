/**
 * Parses a comma-separated `CORS_ORIGINS` env value into an explicit allow-list.
 *
 * An explicit allow-list (defaulting to the local web dev origin) prevents
 * reflecting arbitrary origins while allowing credentials — effectively closing
 * the same-origin policy bypass that `origin: true` would create.
 */
export function parseAllowedOrigins(raw: string | undefined): string[] {
  const origins = (raw ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return origins.length > 0 ? origins : ['http://localhost:3000'];
}
