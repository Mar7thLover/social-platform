/** Match #hashtag tokens (letters, numbers, underscore; Unicode letters allowed). */
const HASHTAG_RE = /(?:^|[^A-Za-z0-9_])#([\p{L}\p{N}_]{1,64})(?![\p{L}\p{N}_])/gu;

/** Extract unique lowercased hashtag names from post content. */
export function parseHashtags(content: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const match of content.matchAll(HASHTAG_RE)) {
    const name = match[1]!.toLowerCase();
    if (!seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  return out;
}
