'use client';
import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Plus, Shield, Trash2 } from 'lucide-react';
import { api, type CommunityDto, type CommunityRoleDto } from '@/lib/api';

/** All grantable permissions with Chinese labels + grouping, mirrors @social/types. */
const PERMISSION_GROUPS: {
  title: string;
  items: { key: string; label: string; hint?: string }[];
}[] = [
  {
    title: '通用',
    items: [
      { key: 'ADMINISTRATOR', label: '管理员', hint: '拥有全部权限，绕过所有限制' },
      { key: 'VIEW_CHANNELS', label: '查看频道' },
      { key: 'MANAGE_COMMUNITY', label: '管理社区', hint: '修改名称 / 简介 / 设置' },
      { key: 'MANAGE_CHANNELS', label: '管理频道' },
      { key: 'MANAGE_ROLES', label: '管理身份组' },
      { key: 'MANAGE_EMOJIS', label: '管理表情' },
    ],
  },
  {
    title: '成员',
    items: [
      { key: 'KICK_MEMBERS', label: '踢出成员' },
      { key: 'BAN_MEMBERS', label: '封禁成员' },
    ],
  },
  {
    title: '内容',
    items: [
      { key: 'CREATE_POSTS', label: '发布帖子' },
      { key: 'SEND_MESSAGES', label: '发送消息' },
      { key: 'MANAGE_MESSAGES', label: '管理消息', hint: '删除 / 置顶他人内容' },
      { key: 'MENTION_EVERYONE', label: '提及全体' },
    ],
  },
];

const DEFAULT_COLOR = '#94a3b8';

export function RolesView({ community }: { community: CommunityDto }) {
  const [roles, setRoles] = useState<CommunityRoleDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [savingPerm, setSavingPerm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canManage = community.myRole === 'owner' || community.myRole === 'admin';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.listRoles(community.slug);
      setRoles(list);
      setSelectedId((cur) => cur ?? list.find((r) => !r.isDefault)?.id ?? list[0]?.id ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, [community.slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = roles.find((r) => r.id === selectedId) ?? null;

  async function createRole() {
    setCreating(true);
    setError(null);
    try {
      const role = await api.createRole(community.slug, { name: '新身份组', color: DEFAULT_COLOR });
      setRoles((prev) => [role, ...prev]);
      setSelectedId(role.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : '创建失败');
    } finally {
      setCreating(false);
    }
  }

  async function patchRole(
    roleId: string,
    patch: { name?: string; color?: string | null; permissions?: string[] },
  ) {
    try {
      const updated = await api.updateRole(community.slug, roleId, patch);
      setRoles((prev) => prev.map((r) => (r.id === roleId ? updated : r)));
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
      void load(); // resync on failure
    }
  }

  async function togglePermission(role: CommunityRoleDto, key: string) {
    if (!canManage || savingPerm) return;
    const has = role.permissions.includes(key);
    const next = has ? role.permissions.filter((p) => p !== key) : [...role.permissions, key];
    setSavingPerm(true);
    setError(null);
    // optimistic
    setRoles((prev) => prev.map((r) => (r.id === role.id ? { ...r, permissions: next } : r)));
    try {
      await api.updateRole(community.slug, role.id, { permissions: next });
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
      void load();
    } finally {
      setSavingPerm(false);
    }
  }

  async function removeRole(role: CommunityRoleDto) {
    if (!window.confirm(`删除身份组「${role.name}」？`)) return;
    try {
      await api.deleteRole(community.slug, role.id);
      setRoles((prev) => prev.filter((r) => r.id !== role.id));
      if (selectedId === role.id) setSelectedId(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败');
    }
  }

  // Move a custom role up/down in the (position-desc) list by swapping positions.
  async function move(role: CommunityRoleDto, dir: -1 | 1) {
    const custom = roles.filter((r) => !r.isDefault); // already position-desc
    const idx = custom.findIndex((r) => r.id === role.id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= custom.length) return;
    const other = custom[swapIdx]!;
    const order = [
      { id: role.id, position: other.position },
      { id: other.id, position: role.position },
    ];
    try {
      const updated = await api.reorderRoles(community.slug, order);
      setRoles(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : '排序失败');
    }
  }

  return (
    <main className="mx-auto flex h-full w-full min-w-0 max-w-[820px] flex-col overflow-hidden card-soft overflow-hidden rounded-2xl">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-2 glass border-b border-border px-5">
        <Shield className="h-[18px] w-[18px] text-primary" />
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5">
          <h1 className="truncate text-[15px] font-semibold leading-tight">身份组</h1>
          <p className="truncate text-xs text-muted-foreground">
            {community.name} · 用身份组管理权限与外观
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => void createRole()}
            disabled={creating}
            className="flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-all hover:brightness-110 disabled:opacity-50"
          >
            {creating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            新建
          </button>
        )}
      </header>

      {error && (
        <p className="border-b border-border bg-destructive/10 px-5 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> 加载中…
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          {/* Role list */}
          <aside className="w-52 shrink-0 overflow-y-auto border-r border-border p-2">
            {roles.map((role) => {
              const customList = roles.filter((r) => !r.isDefault);
              const customIdx = customList.findIndex((r) => r.id === role.id);
              return (
                <div
                  key={role.id}
                  className={`group flex items-center gap-1 rounded-lg px-1 ${
                    selectedId === role.id ? 'bg-primary/15' : 'hover:bg-foreground/5'
                  }`}
                >
                  <button
                    onClick={() => setSelectedId(role.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 py-2 pl-2 text-left text-sm"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: role.color ?? DEFAULT_COLOR }}
                    />
                    <span className="truncate">{role.name}</span>
                  </button>
                  {canManage && !role.isDefault && (
                    <div className="flex shrink-0 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        onClick={() => void move(role, -1)}
                        disabled={customIdx === 0}
                        className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
                        title="上移"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => void move(role, 1)}
                        disabled={customIdx === customList.length - 1}
                        className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
                        title="下移"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </aside>

          {/* Role editor */}
          <section className="min-w-0 flex-1 overflow-y-auto p-5">
            {!selected ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                选择一个身份组进行编辑
              </p>
            ) : (
              <RoleEditor
                key={selected.id}
                role={selected}
                canManage={canManage}
                onRename={(name) => void patchRole(selected.id, { name })}
                onColor={(color) => void patchRole(selected.id, { color })}
                onToggle={(key) => void togglePermission(selected, key)}
                onDelete={() => void removeRole(selected)}
              />
            )}
          </section>
        </div>
      )}
    </main>
  );
}

function RoleEditor({
  role,
  canManage,
  onRename,
  onColor,
  onToggle,
  onDelete,
}: {
  role: CommunityRoleDto;
  canManage: boolean;
  onRename: (name: string) => void;
  onColor: (color: string) => void;
  onToggle: (key: string) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(role.name);
  const isAdmin = role.permissions.includes('ADMINISTRATOR');

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-3">
        <label className="block flex-1">
          <span className="mb-1.5 block text-xs font-medium text-muted-foreground">名称</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name !== role.name && onRename(name.trim())}
            disabled={!canManage || role.isDefault}
            maxLength={64}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2 disabled:opacity-60"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-muted-foreground">颜色</span>
          <input
            type="color"
            value={role.color ?? DEFAULT_COLOR}
            onChange={(e) => onColor(e.target.value)}
            disabled={!canManage}
            className="h-10 w-12 cursor-pointer rounded-lg border border-input bg-background disabled:opacity-60"
          />
        </label>
      </div>

      {role.isDefault && (
        <p className="rounded-lg bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
          这是默认的 <span className="font-semibold">@everyone</span>{' '}
          身份组，应用于所有成员，不可删除或重命名。
        </p>
      )}

      <div className="space-y-5">
        {PERMISSION_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((perm) => {
                const checked = role.permissions.includes(perm.key);
                // ADMINISTRATOR implies everything; visually reflect that.
                const effective = checked || (isAdmin && perm.key !== 'ADMINISTRATOR');
                return (
                  <label
                    key={perm.key}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-foreground/5 ${
                      !canManage ? 'cursor-default' : ''
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm">{perm.label}</span>
                      {perm.hint && (
                        <span className="block text-xs text-muted-foreground">{perm.hint}</span>
                      )}
                    </span>
                    <input
                      type="checkbox"
                      checked={effective}
                      disabled={!canManage || (isAdmin && perm.key !== 'ADMINISTRATOR')}
                      onChange={() => onToggle(perm.key)}
                      className="h-4 w-4 shrink-0 accent-primary"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {canManage && !role.isDefault && (
        <button
          onClick={onDelete}
          className="flex items-center gap-1.5 rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10"
        >
          <Trash2 className="h-3.5 w-3.5" /> 删除身份组
        </button>
      )}
    </div>
  );
}
