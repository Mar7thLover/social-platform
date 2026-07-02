'use client';
import type { ReactNode } from 'react';
import { Compass, Home, Bookmark, Plus } from 'lucide-react';
import type { CommunityDto } from '@/lib/api';
import type { Selection } from '@/lib/selection';
import { Avatar } from './avatar';

export function ServerRail({
  communities,
  selection,
  onHome,
  onExplore,
  onBookmarks,
  onSelect,
  onCreate,
}: {
  communities: CommunityDto[];
  selection: Selection;
  onHome: () => void;
  onExplore: () => void;
  onBookmarks: () => void;
  onSelect: (c: CommunityDto) => void;
  onCreate: () => void;
}) {
  return (
    <nav className="flex h-full w-[76px] flex-col items-center gap-2 overflow-y-auto py-3">
      <RailButton title="主页" active={selection.kind === 'home'} onClick={onHome}>
        <Home className="h-5 w-5" />
      </RailButton>
      <RailButton title="探索" active={selection.kind === 'explore'} onClick={onExplore}>
        <Compass className="h-5 w-5" />
      </RailButton>
      <RailButton title="收藏" active={selection.kind === 'bookmarks'} onClick={onBookmarks}>
        <Bookmark className="h-5 w-5" />
      </RailButton>

      <div className="my-1 h-px w-8 bg-border" />

      {communities.map((c) => {
        const active = selection.kind === 'community' && selection.community.id === c.id;
        return (
          <RailSlot key={c.id} active={active}>
            <button
              title={c.name}
              onClick={() => onSelect(c)}
              className={`transition-all duration-200 ${
                active ? '' : 'opacity-85 hover:-translate-y-0.5 hover:opacity-100'
              }`}
            >
              <Avatar
                seed={c.id}
                name={c.name}
                src={c.iconUrl}
                square
                className={`h-12 w-12 text-base transition-all duration-200 ${
                  active
                    ? 'rounded-xl ring-2 ring-primary ring-offset-2 ring-offset-background'
                    : 'hover:rounded-xl'
                }`}
              />
            </button>
          </RailSlot>
        );
      })}

      <button
        title="创建社区"
        onClick={onCreate}
        className="mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-dashed border-primary/40 bg-transparent text-primary transition-all duration-200 hover:rounded-xl hover:border-solid hover:bg-primary hover:text-primary-foreground hover:shadow-[var(--shadow-primary)]"
      >
        <Plus className="h-5 w-5" />
      </button>
    </nav>
  );
}

/** Icon button for the fixed nav entries (home / explore / bookmarks). */
function RailButton({
  title,
  active,
  onClick,
  children,
}: {
  title: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <RailSlot active={active}>
      <button
        title={title}
        onClick={onClick}
        className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200 ${
          active
            ? 'bg-primary text-primary-foreground shadow-[var(--shadow-primary)]'
            : 'border border-border/70 bg-card text-muted-foreground shadow-sm hover:-translate-y-0.5 hover:rounded-xl hover:bg-accent hover:text-accent-foreground'
        }`}
      >
        {children}
      </button>
    </RailSlot>
  );
}

/** Wraps a rail item with the left active pill indicator. */
function RailSlot({ children, active }: { children: ReactNode; active?: boolean }) {
  return (
    <div className="group relative flex w-full shrink-0 justify-center">
      <span
        className={`absolute left-0 top-1/2 w-1 -translate-y-1/2 rounded-r-full bg-primary transition-all duration-200 ${
          active ? 'h-7 opacity-100' : 'h-2 opacity-0 group-hover:h-4 group-hover:opacity-60'
        }`}
      />
      {children}
    </div>
  );
}
