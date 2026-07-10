'use client';
import { Loader2, Search } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { api, type SearchResults } from '@/lib/api';
import { errorMessage, toast } from '@/lib/toast';
import { Avatar } from './avatar';

export function SearchBox({
  onOpenProfile,
  onOpenCommunity,
  onOpenPost,
  onOpenTag,
}: {
  onOpenProfile: (username: string) => void;
  onOpenCommunity: (slug: string) => void;
  onOpenPost: (id: string) => void;
  onOpenTag?: (name: string) => void;
}) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!q.trim()) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        setResults(await api.search(q));
        setOpen(true);
      } catch (e) {
        toast.error(errorMessage(e, '搜索失败'));
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  function pick(fn: () => void) {
    fn();
    setOpen(false);
    setQ('');
    setResults(null);
  }

  const hasResults =
    !!results &&
    (results.actors.length > 0 || results.posts.length > 0 || (results.tags?.length ?? 0) > 0);

  return (
    <div className="relative">
      <div className="card-soft flex items-center gap-2 rounded-full px-4 py-2.5 text-sm transition-all duration-200 focus-within:border-ring/60 focus-within:shadow-[0_0_0_3px_hsl(var(--ring)/0.15)]">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => results && setOpen(true)}
          placeholder="搜索社区、用户、帖子、话题"
          className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
        />
        {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </div>

      {open && (
        <>
          <button
            aria-label="关闭"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="menu-pop absolute left-0 right-0 z-50 mt-2 max-h-[28rem] overflow-y-auto p-2 [--pop-origin:top_center]">
            {!hasResults ? (
              <p className="px-2 py-5 text-center text-sm text-muted-foreground">
                {q.trim() ? '没有匹配结果' : '输入关键词搜索'}
              </p>
            ) : (
              <>
                {(results!.tags?.length ?? 0) > 0 && onOpenTag && (
                  <Section title="话题">
                    {results!.tags.map((t) => (
                      <button
                        key={t.name}
                        onClick={() => pick(() => onOpenTag(t.name))}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-foreground/5"
                      >
                        <span className="truncate text-sm font-medium text-primary">#{t.name}</span>
                        <span className="text-xs text-muted-foreground">{t.postCount}</span>
                      </button>
                    ))}
                  </Section>
                )}
                {results!.actors.length > 0 && (
                  <Section title="用户与社区">
                    {results!.actors.map((a) => {
                      const name = a.displayName ?? a.username;
                      const isCommunity = a.type === 'community';
                      return (
                        <button
                          key={a.id}
                          onClick={() =>
                            pick(() =>
                              isCommunity ? onOpenCommunity(a.username) : onOpenProfile(a.username),
                            )
                          }
                          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-foreground/5"
                        >
                          <Avatar
                            seed={a.handle}
                            name={name}
                            src={a.avatarUrl}
                            square={isCommunity}
                            className="h-8 w-8 text-xs"
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">
                              {name}
                              {isCommunity && (
                                <span className="ml-1 text-xs text-muted-foreground">· 社区</span>
                              )}
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {a.handle}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </Section>
                )}
                {results!.posts.length > 0 && (
                  <Section title="帖子">
                    {results!.posts.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => pick(() => onOpenPost(p.id))}
                        className="block w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-foreground/5"
                      >
                        <span className="block truncate text-sm">{p.text || '(无文本)'}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {p.authorName}
                          {p.communityName ? ` · ${p.communityName}` : ''}
                        </span>
                      </button>
                    ))}
                  </Section>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-1">
      <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      {children}
    </div>
  );
}
