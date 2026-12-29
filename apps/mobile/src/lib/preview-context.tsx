import { createContext, use, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { messages } from '@rantelio/i18n';
import type { Locale } from '@rantelio/i18n';
import { palettes } from '@rantelio/design-tokens';
import type { Theme } from '@rantelio/design-tokens';
import {NativePreferences} from './native-preferences';
import {bookingStorage} from './booking-client';
import {accountTransport} from './account-client';
import type {Appearance} from './native-preferences';
import { createDraft } from '@rantelio/preview';
import type { PreviewState } from '@rantelio/preview';

function usePreviewState() {
  const systemTheme = useColorScheme();
  const [preferenceStore]=useState(()=>new NativePreferences(bookingStorage,{load:(actor,signal)=>accountTransport({operation:'profile',expectedActorId:actor},signal),save:(actor,profile,signal)=>accountTransport({operation:'saveProfile',expectedActorId:actor,...profile},signal)}));
  const preferences=useSyncExternalStore(preferenceStore.subscribe,preferenceStore.getSnapshot,preferenceStore.getSnapshot);
  useEffect(()=>{preferenceStore.boot();return()=>preferenceStore.dispose();},[preferenceStore]);
  const locale=preferences.locale,appearance=preferences.appearance;
  const theme:Theme=appearance==='system'?(systemTheme==='dark'?'dark':'light'):appearance;
  const setLocale=useCallback((value:Locale)=>preferenceStore.change({locale:value}),[preferenceStore]);
  const setAppearance=useCallback((value:Appearance)=>preferenceStore.change({appearance:value}),[preferenceStore]);
  const setTheme=useCallback((value:Theme)=>setAppearance(value),[setAppearance]);
  const [state,setState] = useState<PreviewState>('content');
  const [favorites,setFavorites] = useState<string[]>([]);
  const [draft,setDraft] = useState(() => createDraft('forma'));
  const [city,setCity] = useState('limassol');
  const [notifications,setNotifications] = useState(false);
  const [catalogueMode,setCatalogueMode]=useState<'live'|'synthetic'>(process.env.EXPO_PUBLIC_DATA_MODE==='synthetic'?'synthetic':'live');
  const toggleFavorite = (id: string) => setFavorites(current => current.includes(id) ? current.filter(value => value !== id) : [...current,id]);
  useEffect(() => { if (typeof document !== 'undefined') { document.documentElement.lang = locale; document.documentElement.style.colorScheme = theme; } },[locale,theme]);
  return { preferenceStore,preferences,appearance,setAppearance,locale,setLocale,theme,setTheme,state,setState,favorites,toggleFavorite,draft,setDraft,city,setCity,notifications,setNotifications,catalogueMode:(process.env.EXPO_PUBLIC_APP_ENV??'development')==='development'?catalogueMode:'live' as const,setCatalogueMode,t:messages[locale],colors:palettes[theme] };
}
const Context = createContext<ReturnType<typeof usePreviewState> | null>(null);
export function PreviewProvider({ children }: { children: ReactNode }) { const value = usePreviewState(); return <Context value={value}>{children}</Context>; }
export function usePreview() { const context = use(Context); if (!context) throw new Error('PreviewProvider required'); return context; }
