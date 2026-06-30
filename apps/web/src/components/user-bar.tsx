'use client';
import { LogOut, Mail, Moon, MoreHorizontal, Settings, Sun, UserRound } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { AccountDto } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import { Avatar } from './avatar';
import { NotificationsBell } from './notifications-bell';

export function UserBar({
  user,
  onOpenProfile,
  onOpenDm,
  onOpenSettings,
}: {
  user: AccountDto | null;
  onOpenProfile: (username: string) => void;
  onOpenDm: () => void;
  onOpenSettings: () => void;
}) {
  const { logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [menu, setMenu] = useState(false);
  if (!user) return null;
  const name = user.actor.displayName ?? user.actor.username;

  return (
    <div className="relative flex items-center gap-1 border-t border-border p-2">
      <button
        onClick={() => onOpenProfile(user.actor.username)}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors hover:bg-foreground/5"
        title="我的主页"
      >
        <Avatar
          seed={user.actor.handle}
          name={name}
          src={user.actor.avatarUrl}
          className="h-9 w-9 text-sm"
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold leading-tight">{name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.actor.handle}</span>
        </span>
      </button>

      <NotificationsBell direction="up" />
      <button
        onClick={() => setMenu((o) => !o)}
        title="更多"
        className="shrink-0 rounded-full p-2 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
      >
        <MoreHorizontal className="h-[18px] w-[18px]" />
      </button>

      {menu && (
        <>
          <button
            aria-label="关闭"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setMenu(false)}
          />
          <div className="absolute bottom-full right-2 z-50 mb-2 w-44 rounded-xl border border-border bg-popover p-1 shadow-2xl shadow-black/30">
            <MenuItem
              icon={<UserRound className="h-4 w-4" />}
              onClick={() => {
                onOpenProfile(user.actor.username);
                setMenu(false);
              }}
            >
              我的主页
            </MenuItem>
            <MenuItem
              icon={<Mail className="h-4 w-4" />}
              onClick={() => {
                onOpenDm();
                setMenu(false);
              }}
            >
              私信
            </MenuItem>
            <MenuItem
              icon={<Settings className="h-4 w-4" />}
              onClick={() => {
                onOpenSettings();
                setMenu(false);
              }}
            >
              设置
            </MenuItem>
            <MenuItem
              icon={theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              onClick={() => toggle()}
            >
              {theme === 'dark' ? '浅色模式' : '深色模式'}
            </MenuItem>
            <MenuItem
              icon={<LogOut className="h-4 w-4" />}
              danger
              onClick={() => {
                void logout();
                setMenu(false);
              }}
            >
              退出登录
            </MenuItem>
          </div>
        </>
      )}
    </div>
  );
}

function MenuItem({
  icon,
  children,
  onClick,
  danger,
}: {
  icon: ReactNode;
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
        danger ? 'text-destructive hover:bg-destructive/10' : 'hover:bg-foreground/5'
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
