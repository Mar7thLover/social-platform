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
    <nav className="glass flex h-full w-[76px] flex-col items-center gap-2 overflow-y-auto border-r border-border py-3">
      <RailSlot active={selection.kind === 'home'}>
        <button
          title="主页"
          onClick={onHome}
          className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200 ${
            selection.kind === 'home'
              ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/25'
              : 'bg-secondary/70 text-muted-foreground hover:rounded-xl hover:bg-accent hover:text-accent-foreground'
          }`}
        >
          <Home className="h-5 w-5" />
        </button>
      </RailSlot>

      <RailSlot active={selection.kind === 'explore'}>
        <button
          title="探索"
          onClick={onExplore}
          className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200 ${
            selection.kind === 'explore'
              ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/25'
              : 'bg-secondary/70 text-muted-foreground hover:rounded-xl hover:bg-accent hover:text-accent-foreground'
          }`}
        >
          <Compass className="h-5 w-5" />
        </button>
      </RailSlot>

      <RailSlot active={selection.kind === 'bookmarks'}>
        <button
          title="收藏"
          onClick={onBookmarks}
          className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200 ${
            selection.kind === 'bookmarks'
              ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/25'
              : 'bg-secondary/70 text-muted-foreground hover:rounded-xl hover:bg-accent hover:text-accent-foreground'
          }`}
        >
          <Bookmark className="h-5 w-5" />
        </button>
      </RailSlot>

      <div className="my-1 h-px w-8 bg-border" />

      {communities.map((c) => {
        const active = selection.kind === 'community' && selection.community.id === c.id;
        return (
          <RailSlot key={c.id} active={active}>
            <button
              title={c.name}
              onClick={() => onSelect(c)}
              className={`transition-all hover:scale-105 ${active ? '' : 'opacity-90 hover:opacity-100'}`}
            >
              <Avatar
                seed={c.id}
                name={c.name}
                src={c.iconUrl}
                square
                className={`h-12 w-12 text-base transition-all ${active ? 'rounded-xl ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}
              />
            </button>
          </RailSlot>
        );
      })}

      <button
        title="创建社区"
        onClick={onCreate}
        className="mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary/70 text-primary transition-all duration-200 hover:rounded-xl hover:bg-primary hover:text-primary-foreground"
      >
        <Plus className="h-5 w-5" />
      </button>
    </nav>
  );
}

/** Wraps a rail item with the left active pill indicator. */
function RailSlot({ children, active }: { children: ReactNode; active?: boolean }) {
  return (
    <div className="relative flex w-full shrink-0 justify-center">
      <span
        className={`absolute left-0 top-1/2 w-1 -translate-y-1/2 rounded-r-full bg-primary transition-all duration-200 ${
          active ? 'h-7 opacity-100' : 'h-2 opacity-0'
        }`}
      />
      {children}
    </div>
  );
}
