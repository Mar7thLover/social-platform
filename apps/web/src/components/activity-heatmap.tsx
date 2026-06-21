'use client';

const WEEKS = 18;
const DAY_MS = 86400000;

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function level(count: number): string {
  if (count <= 0) return 'bg-foreground/[0.06]';
  if (count < 2) return 'bg-primary/30';
  if (count < 4) return 'bg-primary/55';
  if (count < 7) return 'bg-primary/80';
  return 'bg-primary';
}

/** GitHub-style contribution grid for the last ~18 weeks. */
export function ActivityHeatmap({ data }: { data: { date: string; count: number }[] }) {
  const counts = new Map(data.map((d) => [d.date, d.count]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // Start on the Sunday of the week WEEKS-1 weeks ago.
  const start = new Date(today.getTime() - (WEEKS - 1) * 7 * DAY_MS);
  start.setDate(start.getDate() - start.getDay());

  const weeks: { key: string; count: number; label: string }[][] = [];
  let total = 0;
  for (let w = 0; w < WEEKS; w++) {
    const col: { key: string; count: number; label: string }[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getTime() + (w * 7 + d) * DAY_MS);
      const key = dayKey(date);
      const count = date > today ? -1 : (counts.get(key) ?? 0);
      if (count > 0) total += count;
      col.push({ key, count, label: `${key}：${count > 0 ? count : 0} 条` });
    }
    weeks.push(col);
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
        <span>近 {WEEKS} 周活跃度</span>
        <span>{total} 条帖子</span>
      </div>
      <div className="flex gap-[3px]">
        {weeks.map((col, i) => (
          <div key={i} className="flex flex-col gap-[3px]">
            {col.map((cell) => (
              <div
                key={cell.key}
                title={cell.label}
                className={`h-[11px] w-[11px] rounded-[3px] ${cell.count < 0 ? 'opacity-0' : level(cell.count)}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
        <span>少</span>
        <span className="h-[10px] w-[10px] rounded-[3px] bg-foreground/[0.06]" />
        <span className="h-[10px] w-[10px] rounded-[3px] bg-primary/30" />
        <span className="h-[10px] w-[10px] rounded-[3px] bg-primary/55" />
        <span className="h-[10px] w-[10px] rounded-[3px] bg-primary/80" />
        <span className="h-[10px] w-[10px] rounded-[3px] bg-primary" />
        <span>多</span>
      </div>
    </div>
  );
}
