'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, Shield } from 'lucide-react';
import { api, type CommunityDto, type MemberDto } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Avatar } from './avatar';

const ROLE_RANK: Record<string, number> = { owner: 100, admin: 75, moderator: 50, member: 10 };
const ROLE_LABEL: Record<string, string> = {
  owner: '群主',
  admin: '管理员',
  moderator: '版主',
  member: '成员',
};
const ROLE_STYLE: Record<string, string> = {
  owner: 'bg-amber-500/15 text-amber-500',
  admin: 'bg-primary/15 text-primary',
  moderator: 'bg-sky-500/15 text-sky-500',
  member: 'bg-secondary text-muted-foreground',
};

export function MembersView({
  community,
  onOpenProfile,
}: {
  community: CommunityDto;
  onOpenProfile: (username: string) => void;
}) {
  const { user } = useAuth();
  const [members, setMembers] = useState<MemberDto[]>([]);
  const [loading, setLoading] = useState(true);

  const myRole = community.myRole ?? null;
  const myRank = myRole ? (ROLE_RANK[myRole] ?? 0) : 0;
  const canManage = myRole === 'owner' || myRole === 'admin';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setMembers(await api.listMembers(community.slug));
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [community.slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function changeRole(actorId: string, role: string) {
    try {
      await api.setMemberRole(community.slug, actorId, role);
      setMembers((prev) => prev.map((m) => (m.actor.id === actorId ? { ...m, role } : m)));
    } catch {
      void load(); // revert via reload on failure
    }
  }

  const assignable = Object.keys(ROLE_RANK).filter((r) => r !== 'owner' && ROLE_RANK[r]! < myRank);

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[680px] flex-col overflow-y-auto border-x border-border bg-card">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b border-border bg-card/80 px-5 backdrop-blur-xl">
        <Shield className="h-5 w-5 text-primary" />
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-bold leading-tight">成员</h1>
          <p className="truncate text-xs text-muted-foreground">
            {community.name} · {community.memberCount} 名成员
          </p>
        </div>
      </header>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> 加载中…
        </div>
      ) : (
        <div className="divide-y divide-border">
          {members.map((m) => {
            const name = m.actor.displayName ?? m.actor.username;
            const isOwner = m.actor.id === community.ownerActorId;
            const isSelf = m.actor.id === user?.actor.id;
            const editable =
              canManage && !isOwner && !isSelf && (ROLE_RANK[m.role] ?? 0) < myRank;
            return (
              <div key={m.actor.id} className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => onOpenProfile(m.actor.username)} className="transition-opacity hover:opacity-80">
                  <Avatar seed={m.actor.handle} name={name} src={m.actor.avatarUrl} className="h-11 w-11 text-base" />
                </button>
                <div className="min-w-0 flex-1">
                  <button
                    onClick={() => onOpenProfile(m.actor.username)}
                    className="block truncate text-left text-sm font-semibold hover:underline"
                  >
                    {name}
                  </button>
                  <p className="truncate text-xs text-muted-foreground">{m.actor.handle}</p>
                </div>
                {editable ? (
                  <select
                    value={m.role}
                    onChange={(e) => void changeRole(m.actor.id, e.target.value)}
                    className="rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-ring"
                  >
                    {/* current role always selectable, plus those below my rank */}
                    {[...new Set([m.role, ...assignable])].map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r] ?? r}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ROLE_STYLE[m.role] ?? ROLE_STYLE.member}`}>
                    {ROLE_LABEL[m.role] ?? m.role}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
