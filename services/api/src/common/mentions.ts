/** Match @username tokens in markdown source (local handles only). */
const MENTION_RE = /@([a-zA-Z0-9_]{1,32})\b/g;

/** Extract unique lowercased usernames mentioned in post/chat content. */
export function parseMentions(content: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const match of content.matchAll(MENTION_RE)) {
    const username = match[1]!.toLowerCase();
    if (!seen.has(username)) {
      seen.add(username);
      out.push(username);
    }
  }
  return out;
}
