'use client';
import { Loader2 } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { AuthGate } from '@/components/auth-gate';
import { useAuth } from '@/lib/auth';
import { DmUnreadProvider } from '@/lib/dm-unread';
import { EmojiProvider } from '@/lib/emojis';
import { SocketProvider } from '@/lib/socket';
import { StickerProvider } from '@/lib/stickers';

export function AuthenticatedApp() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!user) return <AuthGate />;

  return (
    <SocketProvider>
      <DmUnreadProvider>
        <EmojiProvider>
          <StickerProvider>
            <AppShell />
          </StickerProvider>
        </EmojiProvider>
      </DmUnreadProvider>
    </SocketProvider>
  );
}
