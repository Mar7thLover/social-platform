'use client';
import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';

export function LoadMoreSentinel({
  hasMore,
  loading,
  onLoadMore,
}: {
  hasMore: boolean;
  loading: boolean;
  onLoadMore: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !hasMore || loading) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onLoadMore();
      },
      { rootMargin: '200px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, loading, onLoadMore]);

  if (!hasMore) return null;

  return (
    <div ref={ref} className="flex items-center justify-center py-6 text-sm text-muted-foreground">
      {loading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> 加载更多…
        </>
      ) : (
        <span className="h-4" />
      )}
    </div>
  );
}
