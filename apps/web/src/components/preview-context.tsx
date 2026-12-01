'use client';
import { createContext, use, useEffect, useState } from 'react';
import type { ReactNode, CSSProperties } from 'react';
import { messages } from '@rantelio/i18n';
import type { Locale } from '@rantelio/i18n';
import { palettes } from '@rantelio/design-tokens';
import type { Theme } from '@rantelio/design-tokens';
import type { PreviewState } from '@rantelio/preview';
import { usePathname } from 'next/navigation';

function usePreviewState() {
  const [locale, setLocale] = useState<Locale>('en');
  const [theme, setTheme] = useState<Theme>('light');
  const [state, setState] = useState<PreviewState>('content');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [notifications, setNotifications] = useState(false);
  const toggleFavorite = (id: string) => setFavorites(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  return { locale, setLocale, theme, setTheme, state, setState, favorites, toggleFavorite, notifications, setNotifications, t: messages[locale] };
}
const PreviewContext = createContext<ReturnType<typeof usePreviewState> | null>(null);
export function PreviewProvider({ children }: { children: ReactNode }) {
  const value = usePreviewState();
  const pathname = usePathname();
  useEffect(() => { document.documentElement.lang = value.locale; document.documentElement.dataset.theme = value.theme; }, [value.locale, value.theme]);
  useEffect(() => {
    if(pathname.startsWith('/book/'))return;
    const key = pathname.startsWith('/book/') ? 'chooseService' : pathname.startsWith('/dashboard') ? 'workspace' : pathname === '/admin' ? 'admin' : pathname === '/explore' ? 'explore' : pathname === '/favorites' ? 'favorites' : pathname === '/login' ? 'login' : pathname === '/register' ? 'register' : pathname === '/privacy' ? 'privacy' : pathname === '/recovery' ? 'forgot' : 'hero';
    document.title = `${value.t[key]} | Rantelio`;
    document.querySelector('meta[name="description"]')?.setAttribute('content',value.t.heroBody);
  },[pathname,value.t]);
  const css = Object.fromEntries(Object.entries(palettes[value.theme]).map(([key, color]) => [`--${key}`, color])) as CSSProperties;
  return <PreviewContext value={value}><div className="preview-root" data-theme={value.theme} style={css}>{children}</div></PreviewContext>;
}
export function usePreview() { const value = use(PreviewContext); if (!value) throw new Error('PreviewProvider required'); return value; }
