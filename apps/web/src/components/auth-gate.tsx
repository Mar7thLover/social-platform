'use client';
import { useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export function AuthGate() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ username, email, password, displayName: displayName || undefined });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '出错了，请重试');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="animate-fade-up glass w-full max-w-sm rounded-3xl border border-border p-8 shadow-[var(--shadow-pop)]">
        <div className="mb-7 flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-primary-foreground shadow-[var(--shadow-primary)]"
            style={{
              backgroundImage:
                'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--primary) / 0.7))',
            }}
          >
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold leading-none">Social</h1>
            <p className="mt-1 text-xs text-muted-foreground">联邦化兴趣社区</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <Field
                label="用户名"
                value={username}
                onChange={setUsername}
                placeholder="字母数字下划线"
              />
              <Field
                label="昵称（可选）"
                value={displayName}
                onChange={setDisplayName}
                placeholder="显示名"
              />
            </>
          )}
          <Field
            label="邮箱"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="you@example.com"
          />
          <Field
            label="密码"
            type="password"
            value={password}
            onChange={setPassword}
            placeholder="至少 8 位"
          />

          {error && (
            <p className="animate-pop-in rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-primary w-full rounded-xl py-2.5 text-sm"
          >
            {busy ? '处理中…' : mode === 'login' ? '登录' : '注册'}
          </button>
        </form>

        <button
          onClick={() => {
            setError(null);
            setMode(mode === 'login' ? 'register' : 'login');
          }}
          className="mt-5 w-full text-center text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          {mode === 'login' ? (
            <>
              没有账号？<span className="font-medium text-primary">注册</span>
            </>
          ) : (
            <>
              已有账号？<span className="font-medium text-primary">登录</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input-soft w-full px-3.5 py-2.5 text-sm"
      />
    </label>
  );
}
