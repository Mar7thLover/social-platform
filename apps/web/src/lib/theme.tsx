'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Theme = 'light' | 'dark';
export type Accent = 'terracotta' | 'ocean' | 'forest' | 'grape' | 'rose' | 'amber';

const THEME_KEY = 'social.theme';
const ACCENT_KEY = 'social.accent';

/** Selectable brand accents. `swatch` is only for the picker dots. */
export const ACCENTS: { id: Accent; label: string; swatch: string }[] = [
  { id: 'terracotta', label: '陶土', swatch: '#C4633F' },
  { id: 'ocean', label: '海洋', swatch: '#2389C9' },
  { id: 'forest', label: '森林', swatch: '#329C6A' },
  { id: 'grape', label: '葡萄', swatch: '#8158CC' },
  { id: 'rose', label: '玫瑰', swatch: '#D6446E' },
  { id: 'amber', label: '琥珀', swatch: '#E89015' },
];

interface ThemeContextValue {
  theme: Theme;
  accent: Accent;
  setTheme: (t: Theme) => void;
  setAccent: (a: Accent) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Reads what the no-flash inline script already applied, then keeps it in sync. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [accent, setAccentState] = useState<Accent>('terracotta');

  useEffect(() => {
    const storedTheme = (localStorage.getItem(THEME_KEY) as Theme | null) ?? 'light';
    setThemeState(storedTheme);
    const storedAccent = (localStorage.getItem(ACCENT_KEY) as Accent | null) ?? 'terracotta';
    document.documentElement.dataset.accent = storedAccent;
    setAccentState(storedAccent);
  }, []);

  const setTheme = useCallback((t: Theme) => {
    document.documentElement.classList.toggle('dark', t === 'dark');
    localStorage.setItem(THEME_KEY, t);
    setThemeState(t);
  }, []);

  const setAccent = useCallback((a: Accent) => {
    document.documentElement.dataset.accent = a;
    localStorage.setItem(ACCENT_KEY, a);
    setAccentState(a);
  }, []);

  const toggle = useCallback(() => {
    setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark');
  }, [setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, accent, setTheme, setAccent, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
