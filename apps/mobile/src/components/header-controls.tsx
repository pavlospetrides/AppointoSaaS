import { Pressable,View } from 'react-native';
import { usePreview } from '../lib/preview-context';
import { IconButton,Label } from './ui';
import {NotificationNavigation} from './notification-navigation';
export function HeaderControls() {
  const { locale,setLocale,theme,setTheme,t } = usePreview();
  return <View style={{ flexDirection:'row',alignItems:'center' }}><NotificationNavigation/><Pressable accessibilityRole="button" accessibilityLabel={t.language} onPress={() => setLocale(locale === 'en' ? 'el' : 'en')} style={{ minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center' }}><Label kind="small" style={{ fontWeight:'600' }}>{locale === 'en' ? 'ΕΛ' : 'EN'}</Label></Pressable><IconButton name={theme === 'light' ? 'moon' : 'sun'} label={theme === 'light' ? t.dark : t.light} onPress={() => setTheme(theme === 'light' ? 'dark' : 'light')} /></View>;
}
