'use client';
import { Loader2 } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { AuthGate } from '@/components/auth-gate';
import { useAuth } from '@/lib/auth';
import { EmojiProvider } from '@/lib/emojis';
import { SocketProvider } from '@/lib/socket';

export default function HomePage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return user ? (
    <SocketProvider>
      <EmojiProvider>
        <AppShell />
      </EmojiProvider>
    </SocketProvider>
  ) : (
    <AuthGate />
  );
}
