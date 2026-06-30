/**
 * Parses a comma-separated `CORS_ORIGINS` env value into an explicit allow-list.
 *
 * Previously every service called `enableCors({ origin: true, credentials: true })`,
 * which reflects *any* request origin back with `Access-Control-Allow-Origin` while
 * also allowing credentials — effectively disabling the same-origin policy for
 * cookie/Authorization-bearing requests. An explicit allow-list (defaulting to the
 * local web dev origin) closes that hole while staying zero-config for local dev.
 */
export function parseAllowedOrigins(raw: string | undefined): string[] {
  const origins = (raw ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return origins.length > 0 ? origins : ['http://localhost:3000'];
}
