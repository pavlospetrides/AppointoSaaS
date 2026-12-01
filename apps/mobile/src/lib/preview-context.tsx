import { createContext, use, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { messages } from '@rantelio/i18n';
import type { Locale } from '@rantelio/i18n';
import { palettes } from '@rantelio/design-tokens';
import type { Theme } from '@rantelio/design-tokens';
import { createDraft } from '@rantelio/preview';
import type { PreviewState } from '@rantelio/preview';

function usePreviewState() {
  const systemTheme = useColorScheme();
  const [locale,setLocale] = useState<Locale>('en');
  const [theme,setTheme] = useState<Theme>(systemTheme === 'dark' ? 'dark' : 'light');
  const [state,setState] = useState<PreviewState>('content');
  const [favorites,setFavorites] = useState<string[]>([]);
  const [draft,setDraft] = useState(() => createDraft('forma'));
  const [city,setCity] = useState('limassol');
  const [notifications,setNotifications] = useState(false);
  const [catalogueMode,setCatalogueMode]=useState<'live'|'synthetic'>(process.env.EXPO_PUBLIC_DATA_MODE==='synthetic'?'synthetic':'live');
  const toggleFavorite = (id: string) => setFavorites(current => current.includes(id) ? current.filter(value => value !== id) : [...current,id]);
  useEffect(() => { if (typeof document !== 'undefined') { document.documentElement.lang = locale; document.documentElement.style.colorScheme = theme; } },[locale,theme]);
  return { locale,setLocale,theme,setTheme,state,setState,favorites,toggleFavorite,draft,setDraft,city,setCity,notifications,setNotifications,catalogueMode,setCatalogueMode,t:messages[locale],colors:palettes[theme] };
}
const Context = createContext<ReturnType<typeof usePreviewState> | null>(null);
export function PreviewProvider({ children }: { children: ReactNode }) { const value = usePreviewState(); return <Context value={value}>{children}</Context>; }
export function usePreview() { const context = use(Context); if (!context) throw new Error('PreviewProvider required'); return context; }
