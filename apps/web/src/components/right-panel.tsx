'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CalendarCheck, Check, Flame, Moon, Sun, Sunrise, Users } from 'lucide-react';
import { api, type CheckInStatus, type CommunityDto, type MemberDto } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Selection } from './app-shell';
import { Avatar } from './avatar';
import { SearchBox } from './search-box';

export function RightPanel({
  selection,
  onOpenProfile,
  onOpenCommunity,
  onOpenPost,
  onOpenMembers,
}: {
  selection: Selection;
  onOpenProfile: (username: string) => void;
  onOpenCommunity: (slug: string) => void;
  onOpenPost: (id: string) => void;
  onOpenMembers: (community: CommunityDto) => void;
}) {
  const community =
    selection.kind === 'community' || selection.kind === 'members' ? selection.community : null;

  return (
    <aside className="hidden h-full w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border bg-background/40 p-4 xl:flex">
      <SearchBox onOpenProfile={onOpenProfile} onOpenCommunity={onOpenCommunity} onOpenPost={onOpenPost} />

      {community ? (
        <CommunityAbout community={community} onOpenMembers={onOpenMembers} onOpenProfile={onOpenProfile} />
      ) : (
        <>
          <ClockCard />
          <CheckInCard />
        </>
      )}
    </aside>
  );
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function greetingFor(hour: number): { label: string; icon: ReactNode } {
  if (hour < 5) return { label: '夜深了', icon: <Moon className="h-4 w-4" /> };
  if (hour < 11) return { label: '早上好', icon: <Sunrise className="h-4 w-4" /> };
  if (hour < 13) return { label: '中午好', icon: <Sun className="h-4 w-4" /> };
  if (hour < 18) return { label: '下午好', icon: <Sun className="h-4 w-4" /> };
  return { label: '晚上好', icon: <Moon className="h-4 w-4" /> };
}

/** Live clock + date — a calm, ambient widget in place of the old profile card. */
function ClockCard() {
  // null until mounted so server and first client render agree (no hydration mismatch).
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const greeting = now ? greetingFor(now.getHours()) : null;
  const hh = now ? String(now.getHours()).padStart(2, '0') : '--';
  const mm = now ? String(now.getMinutes()).padStart(2, '0') : '--';
  const ss = now ? String(now.getSeconds()).padStart(2, '0') : '--';
  const dateLabel = now ? `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日` : '';
  const weekday = now ? (WEEKDAYS[now.getDay()] ?? '') : '';

  return (
    <section className="card-soft overflow-hidden rounded-2xl">
      <div className="flex items-center gap-2 bg-gradient-to-br from-primary/80 via-primary/45 to-amber-300/45 px-5 py-3 text-sm font-medium text-primary-foreground">
        {greeting?.icon ?? <Sun className="h-4 w-4" />}
        <span>{greeting?.label ?? '你好'}</span>
      </div>
      <div className="px-5 pb-5 pt-4">
        <div className="flex items-baseline gap-1.5 font-semibold tracking-tight">
          <span className="text-[2.75rem] leading-none tabular-nums">
            {hh}:{mm}
          </span>
          <span className="text-xl tabular-nums text-muted-foreground">{ss}</span>
        </div>
        <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <span>{dateLabel}</span>
          {weekday && (
            <span className="rounded-md bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground">
              {weekday}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

// ---- Daily check-in (每日签到) ---------------------------------------------
// Backed by the api service (/check-in). Streak/total are computed server-side;
// the weekly calendar is derived from the returned UTC day strings.
const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

/** UTC day string (YYYY-MM-DD) offset by `delta` days from today. */
function utcDay(delta = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
/** Mon–Sun of the current UTC week, as day strings. */
function weekDays(): string[] {
  const dow = (new Date().getUTCDay() + 6) % 7; // Monday = 0
  return Array.from({ length: 7 }, (_, i) => utcDay(i - dow));
}

const CONFETTI_COLORS = ['#C4633F', '#E89015', '#329C6A', '#2389C9', '#8158CC', '#D6446E'];

/** Tiny dependency-free confetti burst centered on an element. Respects reduced-motion. */
function fireConfetti(anchor: HTMLElement | null) {
  if (!anchor || typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const rect = anchor.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  for (let i = 0; i < 28; i++) {
    const el = document.createElement('div');
    const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? '#C4633F';
    const angle = Math.random() * Math.PI * 2;
    const dist = 50 + Math.random() * 90;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 30;
    const size = 6 + Math.random() * 6;
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${color};border-radius:2px;pointer-events:none;z-index:9999;will-change:transform,opacity;`;
    document.body.appendChild(el);
    const anim = el.animate(
      [
        { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${Math.random() * 360}deg)`,
          opacity: 1,
          offset: 0.7,
        },
        {
          transform: `translate(calc(-50% + ${dx * 1.1}px), calc(-50% + ${dy + 170}px)) rotate(${Math.random() * 540}deg)`,
          opacity: 0,
        },
      ],
      { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(.21,.6,.35,1)' },
    );
    anim.onfinish = () => el.remove();
  }
}

function CheckInCard() {
  const { user } = useAuth();
  const actorId = user?.actor.id;
  const [status, setStatus] = useState<CheckInStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState<string | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!actorId) return;
    let active = true;
    api
      .checkInStatus()
      .then((s) => active && setStatus(s))
      .catch(() => active && setStatus({ checkedToday: false, streak: 0, total: 0, days: [] }));
    return () => {
      active = false;
    };
  }, [actorId]);

  async function checkIn() {
    if (busy || !status || status.checkedToday) return;
    setBusy(true);
    try {
      const next = await api.checkIn();
      setStatus(next);
      fireConfetti(btnRef.current);
      const milestone = [365, 100, 30, 14, 7, 3].find((m) => next.streak === m);
      setCelebrate(milestone ? `🎉 连续签到 ${milestone} 天！` : `✅ 已签到 · 连续 ${next.streak} 天`);
      window.setTimeout(() => setCelebrate(null), 3200);
    } catch {
      /* leave state as-is */
    } finally {
      setBusy(false);
    }
  }

  const loaded = status !== null;
  const checkedToday = status?.checkedToday ?? false;
  const streak = status?.streak ?? 0;
  const total = status?.total ?? 0;
  const set = new Set(status?.days ?? []);
  const today = utcDay(0);
  const week = weekDays().map((key, i) => ({
    key,
    label: WEEKDAY_LABELS[i] ?? '',
    dayNum: Number(key.slice(8, 10)),
    checked: set.has(key),
    isToday: key === today,
    isFuture: key > today,
  }));

  return (
    <section className="card-soft rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <CalendarCheck className="h-4 w-4 text-primary" /> 每日签到
        </span>
        <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <Flame className={`h-3.5 w-3.5 ${streak > 0 ? 'text-orange-500' : ''}`} />
          连续 {streak} 天
        </span>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1">
        {week.map((d) => {
          const dot = d.checked
            ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/25'
            : d.isToday
              ? 'border-2 border-dashed border-primary/50 text-primary'
              : d.isFuture
                ? 'bg-secondary/50 text-muted-foreground/40'
                : 'bg-secondary text-muted-foreground';
          return (
            <div key={d.key} className="flex flex-col items-center gap-1.5">
              <span className="text-[10px] text-muted-foreground">{d.label}</span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-colors ${dot}`}
              >
                {d.checked ? <Check className="h-4 w-4" /> : d.dayNum}
              </span>
            </div>
          );
        })}
      </div>

      {celebrate && (
        <div className="mt-4 rounded-xl bg-accent px-3 py-2 text-center text-sm font-medium text-accent-foreground">
          {celebrate}
        </div>
      )}

      <button
        ref={btnRef}
        onClick={() => void checkIn()}
        disabled={!loaded || busy || checkedToday}
        className={`mt-4 w-full rounded-xl py-2.5 text-sm font-semibold transition-all ${
          checkedToday
            ? 'cursor-default bg-secondary text-muted-foreground'
            : 'bg-primary text-primary-foreground shadow-sm shadow-primary/25 hover:brightness-110 active:scale-[0.98] disabled:opacity-50'
        }`}
      >
        {checkedToday ? '今日已签到 ✓' : busy ? '签到中…' : '签 到'}
      </button>
      <p className="mt-2 text-center text-[11px] text-muted-foreground">累计签到 {total} 天</p>
    </section>
  );
}

function CommunityAbout({
  community,
  onOpenMembers,
  onOpenProfile,
}: {
  community: CommunityDto;
  onOpenMembers: (c: CommunityDto) => void;
  onOpenProfile: (u: string) => void;
}) {
  const [members, setMembers] = useState<MemberDto[]>([]);
  useEffect(() => {
    let active = true;
    api
      .listMembers(community.slug)
      .then((m) => active && setMembers(m))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [community.slug]);

  return (
    <section className="card-soft rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <Avatar seed={community.id} name={community.name} square className="h-11 w-11 text-base" />
        <div className="min-w-0">
          <p className="truncate font-bold leading-tight">{community.name}</p>
          <p className="text-xs text-muted-foreground">{community.memberCount} 名成员</p>
        </div>
      </div>
      {community.description && (
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{community.description}</p>
      )}

      <button
        onClick={() => onOpenMembers(community)}
        className="mt-4 flex w-full items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
      >
        <span className="flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" /> 成员
        </span>
        <span className="normal-case">查看全部</span>
      </button>
      <div className="mt-3 flex flex-wrap gap-2">
        {members.slice(0, 10).map((m) => (
          <button
            key={m.actor.id}
            onClick={() => onOpenProfile(m.actor.username)}
            title={m.actor.displayName ?? m.actor.username}
            className="transition-transform hover:scale-110"
          >
            <Avatar
              seed={m.actor.handle}
              name={m.actor.displayName ?? m.actor.username}
              src={m.actor.avatarUrl}
              className="h-9 w-9 text-xs"
            />
          </button>
        ))}
      </div>
    </section>
  );
}
