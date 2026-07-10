'use client';
import { Compass, Hash, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, type CommunityDto, type PostDto, type TagDto } from '@/lib/api';
import { Avatar } from './avatar';
import { PostCard } from './post-card';
import { FeedSkeleton } from './skeleton';
import { LoadMoreSentinel } from './load-more-sentinel';

export function ExploreView({
  communities,
  posts,
  loading,
  hasMore,
  loadingMore,
  onLoadMore,
  onSelectCommunity,
  onSelectTag,
  onToggleReaction,
  onOpenProfile,
  onOpenPost,
  onPostUpdated,
  onPostDeleted,
}: {
  communities: CommunityDto[];
  posts: PostDto[];
  loading: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onSelectCommunity: (slug: string) => void;
  onSelectTag?: (name: string) => void;
  onToggleReaction: (post: PostDto, emoji: string) => void;
  onOpenProfile: (username: string) => void;
  onOpenPost: (id: string) => void;
  onPostUpdated: (post: PostDto) => void;
  onPostDeleted: (id: string) => void;
}) {
  const [trending, setTrending] = useState<TagDto[]>([]);

  useEffect(() => {
    void api
      .trendingTags(8)
      .then(setTrending)
      .catch(() => setTrending([]));
  }, []);

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col overflow-y-auto card-soft overflow-hidden rounded-2xl">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-2 glass border-b border-border px-5">
        <Compass className="h-[18px] w-[18px] text-primary" />
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
          <h1 className="text-[15px] font-semibold leading-tight">探索</h1>
          <p className="truncate text-xs text-muted-foreground">发现社区 · 全域动态</p>
        </div>
      </header>

      <section className="p-4">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          发现社区
        </h2>
        {communities.length === 0 ? (
          <p className="text-sm text-muted-foreground">还没有社区。</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {communities.map((c) => (
              <button
                key={c.id}
                onClick={() => onSelectCommunity(c.slug)}
                className="flex flex-col gap-2 rounded-2xl border border-border bg-background/40 p-3 text-left transition-colors hover:border-primary/40 hover:bg-foreground/[0.03]"
              >
                <div className="flex items-center gap-2.5">
                  <Avatar
                    seed={c.id}
                    name={c.name}
                    src={c.iconUrl}
                    square
                    className="h-10 w-10 text-sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold leading-tight">{c.name}</p>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Users className="h-3 w-3" /> {c.memberCount}
                    </p>
                  </div>
                </div>
                {c.description && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {c.description}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {trending.length > 0 && onSelectTag && (
        <section className="border-t border-border px-4 py-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            热门话题
          </h2>
          <div className="flex flex-wrap gap-2">
            {trending.map((t) => (
              <button
                key={t.name}
                onClick={() => onSelectTag(t.name)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/40 px-3 py-1.5 text-sm transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
              >
                <Hash className="h-3.5 w-3.5" />
                <span className="font-medium">{t.name}</span>
                <span className="text-xs text-muted-foreground">{t.postCount}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="border-t border-border">
        <h2 className="px-5 pb-2 pt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          全域动态
        </h2>
        {loading ? (
          <FeedSkeleton count={4} />
        ) : posts.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-muted-foreground">还没有公开帖子</div>
        ) : (
          <div className="divide-y divide-border">
            {posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                onToggleReaction={onToggleReaction}
                onOpenProfile={onOpenProfile}
                onOpenPost={onOpenPost}
                onUpdated={onPostUpdated}
                onDeleted={onPostDeleted}
              />
            ))}
            <LoadMoreSentinel
              hasMore={!!hasMore}
              loading={!!loadingMore}
              onLoadMore={onLoadMore ?? (() => {})}
            />
          </div>
        )}
      </div>
    </main>
  );
}
