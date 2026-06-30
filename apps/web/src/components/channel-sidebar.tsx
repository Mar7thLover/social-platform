'use client';
import {
  Compass,
  FileText,
  Hash,
  Home,
  Image as ImageIcon,
  Mail,
  MessageCircle,
  MessagesSquare,
  Settings,
  Shield,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { AccountDto, ChannelDto, CommunityDto } from '@/lib/api';
import type { Selection } from '@/lib/selection';
import { Avatar } from './avatar';
import { UserBar } from './user-bar';

const CHANNEL_ICON: Record<string, LucideIcon> = {
  feed: Hash,
  chat: MessageCircle,
  blog: FileText,
  media: ImageIcon,
  forum: MessagesSquare,
  video: Video,
};

export function ChannelSidebar({
  selection,
  user,
  onHome,
  onExplore,
  onJoin,
  onLeave,
  onSelectChannel,
  onOpenMembers,
  onOpenRoles,
  onOpenServerSettings,
  onOpenProfile,
  onOpenDm,
  onOpenSettings,
}: {
  selection: Selection;
  user: AccountDto | null;
  onHome: () => void;
  onExplore: () => void;
  onJoin: (slug: string) => void;
  onLeave: (slug: string) => void;
  onSelectChannel: (channel: ChannelDto | null) => void;
  onOpenMembers: (community: CommunityDto) => void;
  onOpenRoles: (community: CommunityDto) => void;
  onOpenServerSettings: (community: CommunityDto) => void;
  onOpenProfile: (username: string) => void;
  onOpenDm: () => void;
  onOpenSettings: () => void;
}) {
  const community: CommunityDto | null =
    selection.kind === 'community' ||
    selection.kind === 'members' ||
    selection.kind === 'roles' ||
    selection.kind === 'serverSettings'
      ? selection.community
      : null;
  const activeChannelId = selection.kind === 'community' ? selection.channel?.id : undefined;
  const membersActive = selection.kind === 'members';
  const rolesActive = selection.kind === 'roles';
  const settingsActive = selection.kind === 'serverSettings';
  const canManage = community?.myRole === 'owner' || community?.myRole === 'admin';

  return (
    <aside className="hidden h-full w-64 shrink-0 flex-col border-r border-border bg-card/30 md:flex">
      <div className="flex-1 overflow-y-auto">
        {!community ? (
          <div className="p-3">
            <nav className="space-y-0.5">
              <NavItem
                icon={<Home className="h-[18px] w-[18px]" />}
                active={selection.kind === 'home'}
                onClick={onHome}
              >
                主页
              </NavItem>
              <NavItem
                icon={<Compass className="h-[18px] w-[18px]" />}
                active={selection.kind === 'explore'}
                onClick={onExplore}
              >
                探索
              </NavItem>
              <NavItem
                icon={<Mail className="h-[18px] w-[18px]" />}
                active={selection.kind === 'dm'}
                onClick={onOpenDm}
              >
                私信
              </NavItem>
            </nav>

            <div className="mt-5 rounded-xl border border-border bg-background/50 p-3 text-xs leading-relaxed text-muted-foreground">
              左侧图标栏是你加入的社区，点 <span className="font-semibold text-primary">＋</span>{' '}
              创建新社区；想发现更多就去
              <button onClick={onExplore} className="font-semibold text-primary hover:underline">
                {' 探索 '}
              </button>
              。
            </div>
          </div>
        ) : (
          <>
            <div className="border-b border-border p-4">
              <button
                onClick={() => onSelectChannel(null)}
                className="flex w-full items-center gap-3 rounded-lg text-left transition-opacity hover:opacity-80"
                title="查看社区时间线"
              >
                <Avatar
                  seed={community.id}
                  name={community.name}
                  src={community.iconUrl}
                  square
                  className="h-11 w-11 text-base"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold leading-tight">{community.name}</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="h-3 w-3" /> {community.memberCount} 名成员
                  </p>
                </div>
              </button>
              {community.joined ? (
                <button
                  onClick={() => onLeave(community.slug)}
                  className="group mt-3 w-full rounded-lg border border-border py-1.5 text-xs font-semibold transition-colors hover:border-destructive/50 hover:text-destructive"
                >
                  <span className="group-hover:hidden">✓ 已加入</span>
                  <span className="hidden group-hover:inline">退出社区</span>
                </button>
              ) : community.membershipStatus === 'pending' ? (
                <div className="mt-3 w-full rounded-lg border border-amber-500/30 bg-amber-500/10 py-1.5 text-center text-xs font-medium text-amber-600 dark:text-amber-400">
                  申请审核中…
                </div>
              ) : community.joinPolicy === 'closed' ? (
                <div className="mt-3 w-full rounded-lg border border-border py-1.5 text-center text-xs font-medium text-muted-foreground">
                  暂不开放加入
                </div>
              ) : (
                <button
                  onClick={() => onJoin(community.slug)}
                  className="mt-3 w-full rounded-lg bg-primary py-1.5 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/25 transition-all hover:brightness-110"
                >
                  {community.joinPolicy === 'request'
                    ? '申请加入'
                    : community.joinPolicy === 'invite'
                      ? '仅限邀请'
                      : '加入社区'}
                </button>
              )}
            </div>
            <div className="space-y-0.5 p-2">
              <button
                onClick={onHome}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
              >
                <Home className="h-4 w-4 shrink-0" /> 返回主页
              </button>
              <button
                onClick={() => onOpenMembers(community)}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                  membersActive
                    ? 'bg-primary/15 font-medium text-foreground'
                    : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
                }`}
              >
                <Users className={`h-4 w-4 shrink-0 ${membersActive ? 'text-primary' : ''}`} /> 成员
              </button>
              {canManage && (
                <button
                  onClick={() => onOpenRoles(community)}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                    rolesActive
                      ? 'bg-primary/15 font-medium text-foreground'
                      : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
                  }`}
                >
                  <Shield className={`h-4 w-4 shrink-0 ${rolesActive ? 'text-primary' : ''}`} />{' '}
                  身份组
                </button>
              )}
              {canManage && (
                <button
                  onClick={() => onOpenServerSettings(community)}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                    settingsActive
                      ? 'bg-primary/15 font-medium text-foreground'
                      : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
                  }`}
                >
                  <Settings
                    className={`h-4 w-4 shrink-0 ${settingsActive ? 'text-primary' : ''}`}
                  />{' '}
                  服务器设置
                </button>
              )}

              <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                频道
              </p>
              {(community.channels ?? []).map((ch) => {
                const Icon = CHANNEL_ICON[ch.type] ?? Hash;
                const active = ch.id === activeChannelId;
                return (
                  <button
                    key={ch.id}
                    onClick={() => onSelectChannel(ch)}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                      active
                        ? 'bg-primary/15 font-medium text-foreground'
                        : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-primary' : ''}`} />
                    <span className="truncate">{ch.name}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      <UserBar
        user={user}
        onOpenProfile={onOpenProfile}
        onOpenDm={onOpenDm}
        onOpenSettings={onOpenSettings}
      />
    </aside>
  );
}

function NavItem({
  icon,
  active,
  onClick,
  children,
}: {
  icon: ReactNode;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors ${
        active
          ? 'bg-primary/15 text-foreground'
          : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
      }`}
    >
      <span className={active ? 'text-primary' : ''}>{icon}</span>
      {children}
    </button>
  );
}
