import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { GeistSans } from 'geist/font/sans';
import { AuthenticatedApp } from '@/components/authenticated-app';
import { AuthProvider } from '@/lib/auth';
import { ThemeProvider } from '@/lib/theme';
import { ToastViewport } from '@/lib/toast';
import './globals.css';

export const metadata: Metadata = {
  title: 'Social — 联邦化兴趣社区',
  description: 'Discord × Misskey 融合：兴趣社区、服务器/频道、时间线、媒体与 Markdown 长文。',
};

// Applies the saved theme + accent before first paint to avoid a flash.
const noFlashTheme = `try{var d=document.documentElement;var t=localStorage.getItem('social.theme')||'light';if(t==='dark')d.classList.add('dark');d.setAttribute('data-accent',localStorage.getItem('social.accent')||'terracotta');}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh" className={GeistSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: noFlashTheme }} />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeProvider>
          {/* The whole app lives in the layout so client-side navigation never
              unmounts it — pages are empty shells that only define routes.
              AppShell reads usePathname() and swaps the center view itself. */}
          <AuthProvider>
            <AuthenticatedApp />
            {children}
          </AuthProvider>
          <ToastViewport />
        </ThemeProvider>
      </body>
    </html>
  );
}
