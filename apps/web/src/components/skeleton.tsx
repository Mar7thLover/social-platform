// Lightweight loading placeholders that mirror real content layout, so the
// transition to loaded content is calm rather than a spinner pop.

function Bar({ className = '' }: { className?: string }) {
  return <div className={`rounded bg-foreground/[0.06] ${className}`} />;
}

/** A single post-shaped skeleton row. */
function PostSkeleton() {
  return (
    <div className="flex animate-pulse gap-3 px-4 py-4">
      <div className="h-11 w-11 shrink-0 rounded-full bg-foreground/[0.06]" />
      <div className="min-w-0 flex-1 space-y-2.5 py-1">
        <Bar className="h-3.5 w-1/3" />
        <Bar className="h-3 w-full" />
        <Bar className="h-3 w-11/12" />
        <Bar className="h-3 w-3/5" />
        <div className="flex gap-2 pt-1.5">
          <Bar className="h-6 w-14 rounded-full" />
          <Bar className="h-6 w-14 rounded-full" />
        </div>
      </div>
    </div>
  );
}

/** A list of post skeletons matching the feed's divided layout. */
export function FeedSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="divide-y divide-border">
      {Array.from({ length: count }, (_, i) => (
        <PostSkeleton key={i} />
      ))}
    </div>
  );
}
