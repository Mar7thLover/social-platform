'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api, type SearchActorHit } from '@/lib/api';
import { Avatar } from './avatar';

type MentionQuery = { start: number; end: number; q: string };

export function MentionTextarea({
  value,
  onChange,
  onKeyDown,
  onFocus,
  onBlur,
  disabled,
  className,
  rows = 3,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  disabled?: boolean;
  className?: string;
  rows?: number;
  placeholder?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<MentionQuery | null>(null);
  const [hits, setHits] = useState<SearchActorHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const detectQuery = useCallback((text: string, cursor: number) => {
    const before = text.slice(0, cursor);
    const match = before.match(/@([a-zA-Z0-9_]*)$/);
    if (!match) {
      setQuery(null);
      return;
    }
    setQuery({
      start: cursor - match[0].length,
      end: cursor,
      q: match[1] ?? '',
    });
    setActiveIdx(0);
  }, []);

  useEffect(() => {
    if (!query) {
      setHits([]);
      return;
    }
    if (!query.q) {
      setHits([]);
      setLoading(false);
      return;
    }
    let active = true;
    const t = window.setTimeout(() => {
      setLoading(true);
      void api
        .search(query.q)
        .then((res) => {
          if (!active) return;
          const people = res.actors.filter((a) => a.type === 'person').slice(0, 6);
          setHits(people);
        })
        .catch(() => active && setHits([]))
        .finally(() => active && setLoading(false));
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [query]);

  const pick = useCallback(
    (username: string) => {
      if (!query || !ref.current) return;
      const next = `${value.slice(0, query.start)}@${username} ${value.slice(query.end)}`;
      onChange(next);
      setQuery(null);
      setHits([]);
      requestAnimationFrame(() => {
        const pos = query.start + username.length + 2;
        ref.current?.focus();
        ref.current?.setSelectionRange(pos, pos);
      });
    },
    [query, value, onChange],
  );

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    onChange(e.target.value);
    detectQuery(e.target.value, e.target.selectionStart ?? e.target.value.length);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (query && hits.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (i + 1) % hits.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (i - 1 + hits.length) % hits.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        pick(hits[activeIdx]!.username);
        return;
      }
      if (e.key === 'Escape') {
        setQuery(null);
        return;
      }
    }
    onKeyDown?.(e);
  }

  return (
    <div className="relative">
      <textarea
        ref={ref}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        onClick={(e) => detectQuery(value, e.currentTarget.selectionStart ?? value.length)}
        disabled={disabled}
        rows={rows}
        placeholder={placeholder}
        className={className}
      />
      {query && (loading || hits.length > 0) && (
        <div className="absolute left-0 top-full z-20 mt-1 w-64 overflow-hidden rounded-xl border border-border bg-popover shadow-lg">
          {loading ? (
            <p className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> 搜索用户…
            </p>
          ) : (
            <ul className="max-h-48 overflow-y-auto py-1">
              {hits.map((a, i) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(a.username)}
                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-foreground/5 ${
                      i === activeIdx ? 'bg-primary/10' : ''
                    }`}
                  >
                    <Avatar
                      seed={a.handle}
                      name={a.displayName ?? a.username}
                      src={a.avatarUrl}
                      className="h-7 w-7 text-xs"
                    />
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{a.displayName ?? a.username}</span>
                      <span className="ml-1 text-muted-foreground">@{a.username}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
