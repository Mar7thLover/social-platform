'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  api,
  clearTokens,
  getRefreshToken,
  getToken,
  onSessionExpired,
  setAuthTokens,
  type AccountDto,
} from './api';
import { toast } from './toast';

interface AuthContextValue {
  user: AccountDto | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (b: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AccountDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onSessionExpired(() => {
      setUser(null);
      toast.error('登录已过期，请重新登录');
    });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (getToken()) {
        try {
          const me = await api.me();
          if (active) setUser(me);
        } catch {
          if (getRefreshToken()) {
            try {
              const res = await api.refresh();
              setAuthTokens(res.accessToken, res.refreshToken);
              const me = await api.me();
              if (active) setUser(me);
            } catch {
              clearTokens();
            }
          } else {
            clearTokens();
          }
        }
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setAuthTokens(res.accessToken, res.refreshToken);
    setUser(res.account);
  }, []);

  const register = useCallback(
    async (b: { username: string; email: string; password: string; displayName?: string }) => {
      const res = await api.register(b);
      setAuthTokens(res.accessToken, res.refreshToken);
      setUser(res.account);
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* best-effort server revoke */
    }
    clearTokens();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      setUser(await api.me());
    } catch {
      /* ignore — keep current user */
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
