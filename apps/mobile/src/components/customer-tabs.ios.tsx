import {NativeTabs} from 'expo-router/native-tabs';
import {usePreview} from '../lib/preview-context';

/** System UITabBar supplies Liquid Glass on supported iOS/Expo Go runtimes.
 * Older iOS and accessibility settings retain the system's native opaque fallback.
 */
export default function CustomerTabs(){
  const {t,colors}=usePreview();
  return <NativeTabs tintColor={colors.accent} backgroundColor={colors.surface} iconColor={{default:colors.muted,selected:colors.accent}} labelStyle={{default:{color:colors.muted},selected:{color:colors.accent}}} disableTransparentOnScrollEdge>
    <NativeTabs.Trigger name="index" accessibilityLabel={t.home}><NativeTabs.Trigger.Icon sf={{default:'house',selected:'house.fill'}}/><NativeTabs.Trigger.Label>{t.home}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="explore" accessibilityLabel={t.explore}><NativeTabs.Trigger.Icon sf="magnifyingglass"/><NativeTabs.Trigger.Label>{t.tabSearch}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="assistant" accessibilityLabel={t.assistant}><NativeTabs.Trigger.Icon sf="sparkles"/><NativeTabs.Trigger.Label>{t.assistant}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="appointments" accessibilityLabel={t.appointments}><NativeTabs.Trigger.Icon sf="calendar"/><NativeTabs.Trigger.Label>{t.bookings}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="profile" accessibilityLabel={t.profile}><NativeTabs.Trigger.Icon sf={{default:'person.crop.circle',selected:'person.crop.circle.fill'}}/><NativeTabs.Trigger.Label>{t.profile}</NativeTabs.Trigger.Label></NativeTabs.Trigger>
  </NativeTabs>;
}
