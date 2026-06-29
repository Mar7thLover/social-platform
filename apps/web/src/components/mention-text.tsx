'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { routeToPath } from '@/lib/routes';

const MENTION_RE = /@([a-zA-Z0-9_]{1,32})\b/g;

/** Render plain text with @username tokens linked to profiles. */
export function MentionText({ text, className }: { text: string; className?: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(MENTION_RE)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    const username = match[1]!;
    parts.push(
      <Link
        key={`${index}-${username}`}
        href={routeToPath({ view: 'profile', username })}
        className="font-medium text-primary hover:underline"
      >
        @{username}
      </Link>,
    );
    last = index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <span className={className}>{parts}</span>;
}
