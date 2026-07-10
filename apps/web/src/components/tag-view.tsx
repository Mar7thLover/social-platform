'use client';
import { Hash } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, type PostDto, type TagDto } from '@/lib/api';
import { errorMessage, toast } from '@/lib/toast';
import { LoadMoreSentinel } from './load-more-sentinel';
import { PostCard } from './post-card';
import { FeedSkeleton } from './skeleton';

export function TagView({
  name,
  onToggleReaction,
  onOpenProfile,
  onOpenPost,
}: {
  name: string;
  onToggleReaction: (post: PostDto, emoji: string) => void;
  onOpenProfile: (username: string) => void;
  onOpenPost: (id: string) => void;
}) {
  const [tag, setTag] = useState<TagDto | null>(null);
  const [posts, setPosts] = useState<PostDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(
    async (before?: string) => {
      const isMore = !!before;
      if (isMore) setLoadingMore(true);
      else setLoading(true);
      try {
        const page = await api.tagTimeline(name, before);
        setTag(page.tag);
        setPosts((prev) => (isMore ? [...prev, ...page.items] : page.items));
        setNextCursor(page.nextCursor);
        setMissing(false);
      } catch (e) {
        if (!isMore) {
          setMissing(true);
          setPosts([]);
          setTag(null);
          toast.error(errorMessage(e, '加载话题失败'));
        }
        setNextCursor(null);
      } finally {
        if (isMore) setLoadingMore(false);
        else setLoading(false);
      }
    },
    [name],
  );

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col overflow-y-auto card-soft overflow-hidden rounded-2xl">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-2 glass border-b border-border px-5">
        <Hash className="h-[18px] w-[18px] text-primary" />
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
          <h1 className="text-[15px] font-semibold leading-tight">#{name}</h1>
          <p className="truncate text-xs text-muted-foreground">
            {tag ? `${tag.postCount} 条帖子` : '话题时间线'}
          </p>
        </div>
      </header>

      {loading ? (
        <FeedSkeleton count={4} />
      ) : missing ? (
        <div className="px-4 py-12 text-center text-sm text-muted-foreground">
          话题不存在或暂无帖子
        </div>
      ) : posts.length === 0 ? (
        <div className="px-4 py-12 text-center text-sm text-muted-foreground">
          还没有带此标签的公开帖子
        </div>
      ) : (
        <div className="divide-y divide-border">
          {posts.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              onToggleReaction={onToggleReaction}
              onOpenProfile={onOpenProfile}
              onOpenPost={onOpenPost}
              onUpdated={(updated) =>
                setPosts((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
              }
              onDeleted={(id) => setPosts((prev) => prev.filter((x) => x.id !== id))}
            />
          ))}
          <LoadMoreSentinel
            hasMore={!!nextCursor}
            loading={loadingMore}
            onLoadMore={() => {
              if (nextCursor && !loadingMore) void load(nextCursor);
            }}
          />
        </div>
      )}
    </main>
  );
}
