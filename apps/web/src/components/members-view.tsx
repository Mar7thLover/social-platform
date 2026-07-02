'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Shield, Tags } from 'lucide-react';
import { api, type CommunityDto, type CommunityRoleDto, type MemberDto } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage, toast } from '@/lib/toast';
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
  // Custom roles (身份组) for badge display + assignment.
  const [roles, setRoles] = useState<CommunityRoleDto[]>([]);
  const [memberRoleIds, setMemberRoleIds] = useState<Record<string, string[]>>({});
  const [openRolePicker, setOpenRolePicker] = useState<string | null>(null);

  const myRole = community.myRole ?? null;
  const myRank = myRole ? (ROLE_RANK[myRole] ?? 0) : 0;
  const canManage = myRole === 'owner' || myRole === 'admin';
  const pendingMembers = members.filter((m) => m.status === 'pending');
  const activeMembers = members.filter((m) => m.status === 'active');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.listMembers(community.slug);
      setMembers(list);
      // Pull custom roles + each member's assignments (best-effort, parallel).
      const customRoles = (await api.listRoles(community.slug)).filter((r) => !r.isDefault);
      setRoles(customRoles);
      const entries = await Promise.all(
        list.map(async (m) => {
          try {
            const mr = await api.memberRoles(community.slug, m.actor.id);
            return [m.actor.id, mr.map((r) => r.id)] as const;
          } catch {
            return [m.actor.id, []] as const;
          }
        }),
      );
      setMemberRoleIds(Object.fromEntries(entries));
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [community.slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleMemberRole(actorId: string, roleId: string) {
    const has = (memberRoleIds[actorId] ?? []).includes(roleId);
    // optimistic
    setMemberRoleIds((prev) => {
      const cur = prev[actorId] ?? [];
      return { ...prev, [actorId]: has ? cur.filter((id) => id !== roleId) : [...cur, roleId] };
    });
    try {
      if (has) await api.unassignRole(community.slug, roleId, actorId);
      else await api.assignRole(community.slug, roleId, actorId);
    } catch (e) {
      toast.error(errorMessage(e, '操作失败'));
      void load(); // resync on failure
    }
  }

  async function changeRole(actorId: string, role: string) {
    try {
      await api.setMemberRole(community.slug, actorId, role);
      setMembers((prev) => prev.map((m) => (m.actor.id === actorId ? { ...m, role } : m)));
    } catch (e) {
      toast.error(errorMessage(e, '操作失败'));
      void load(); // revert via reload on failure
    }
  }

  async function reviewMember(actorId: string, action: 'approve' | 'reject') {
    try {
      await api.reviewMembership(community.slug, actorId, action);
      setMembers((prev) =>
        action === 'approve'
          ? prev.map((m) => (m.actor.id === actorId ? { ...m, status: 'active' } : m))
          : prev.filter((m) => m.actor.id !== actorId),
      );
      toast.success(action === 'approve' ? '已批准加入' : '已拒绝申请');
    } catch (e) {
      toast.error(errorMessage(e, '操作失败'));
    }
  }

  const assignable = Object.keys(ROLE_RANK).filter((r) => r !== 'owner' && ROLE_RANK[r]! < myRank);

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col overflow-y-auto card-soft overflow-hidden rounded-2xl">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-2 glass border-b border-border px-5">
        <Shield className="h-[18px] w-[18px] text-primary" />
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
          <h1 className="truncate text-[15px] font-semibold leading-tight">成员</h1>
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
        <div>
          {canManage && pendingMembers.length > 0 && (
            <section className="border-b border-border bg-amber-500/5 p-4">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                待审核 ({pendingMembers.length})
              </h2>
              <div className="space-y-2">
                {pendingMembers.map((m) => {
                  const name = m.actor.displayName ?? m.actor.username;
                  return (
                    <div
                      key={m.actor.id}
                      className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2"
                    >
                      <button
                        onClick={() => onOpenProfile(m.actor.username)}
                        className="transition-opacity hover:opacity-80"
                      >
                        <Avatar
                          seed={m.actor.handle}
                          name={name}
                          src={m.actor.avatarUrl}
                          className="h-9 w-9 text-sm"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{name}</p>
                        <p className="truncate text-xs text-muted-foreground">{m.actor.handle}</p>
                      </div>
                      <button
                        onClick={() => void reviewMember(m.actor.id, 'approve')}
                        className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
                      >
                        批准
                      </button>
                      <button
                        onClick={() => void reviewMember(m.actor.id, 'reject')}
                        className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                      >
                        拒绝
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          <div className="divide-y divide-border">
            {activeMembers.map((m) => {
              const name = m.actor.displayName ?? m.actor.username;
              const isOwner = m.actor.id === community.ownerActorId;
              const isSelf = m.actor.id === user?.actor.id;
              const editable =
                canManage && !isOwner && !isSelf && (ROLE_RANK[m.role] ?? 0) < myRank;
              return (
                <div key={m.actor.id} className="flex items-center gap-3 px-4 py-3">
                  <button
                    onClick={() => onOpenProfile(m.actor.username)}
                    className="transition-opacity hover:opacity-80"
                  >
                    <Avatar
                      seed={m.actor.handle}
                      name={name}
                      src={m.actor.avatarUrl}
                      className="h-11 w-11 text-base"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      onClick={() => onOpenProfile(m.actor.username)}
                      className="block truncate text-left text-sm font-semibold hover:underline"
                    >
                      {name}
                    </button>
                    <div className="flex flex-wrap items-center gap-1">
                      <p className="truncate text-xs text-muted-foreground">{m.actor.handle}</p>
                      {(memberRoleIds[m.actor.id] ?? []).map((rid) => {
                        const r = roles.find((x) => x.id === rid);
                        if (!r) return null;
                        return (
                          <span
                            key={rid}
                            className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                            style={{
                              color: r.color ?? undefined,
                              backgroundColor: `${r.color ?? '#94a3b8'}1f`,
                            }}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: r.color ?? '#94a3b8' }}
                            />
                            {r.name}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {canManage && roles.length > 0 && (
                    <div className="relative">
                      <button
                        onClick={() =>
                          setOpenRolePicker((cur) => (cur === m.actor.id ? null : m.actor.id))
                        }
                        title="分配身份组"
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                      >
                        <Tags className="h-4 w-4" />
                      </button>
                      {openRolePicker === m.actor.id && (
                        <RolePicker
                          roles={roles}
                          active={memberRoleIds[m.actor.id] ?? []}
                          onToggle={(rid) => void toggleMemberRole(m.actor.id, rid)}
                          onClose={() => setOpenRolePicker(null)}
                        />
                      )}
                    </div>
                  )}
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
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ROLE_STYLE[m.role] ?? ROLE_STYLE.member}`}
                    >
                      {ROLE_LABEL[m.role] ?? m.role}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}

function RolePicker({
  roles,
  active,
  onToggle,
  onClose,
}: {
  roles: CommunityRoleDto[];
  active: string[];
  onToggle: (roleId: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute right-0 top-9 z-20 w-48 rounded-xl border border-border bg-card p-1.5 shadow-lg"
    >
      <p className="px-2 py-1 text-xs font-semibold text-muted-foreground">身份组</p>
      <div className="max-h-60 overflow-y-auto">
        {roles.map((r) => {
          const on = active.includes(r.id);
          return (
            <label
              key={r.id}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-foreground/5"
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => onToggle(r.id)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: r.color ?? '#94a3b8' }}
              />
              <span className="truncate">{r.name}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
