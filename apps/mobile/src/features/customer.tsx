import {NativePrivacyPanel} from './privacy';
import {AccountSettings,CustomerRequests} from './customer-account';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { previewAppointments, providers } from '@rantelio/preview';
import { localDate, money } from '@rantelio/i18n';
import { useAuth } from '../lib/auth-context';
import { usePreview } from '../lib/preview-context';
import { Action, Chip, DataState, Field, Icon, Label, Notice, Page, Panel, ProviderCard, Row } from '../components/ui';
import {useCatalogueMode} from '../lib/catalogue-mode';
import {LiveAppointments} from './customer-appointments';
import {LiveAssistant} from './assistant';

export function AppointmentsScreen() {
  return useCatalogueMode()==='synthetic'?<SyntheticAppointmentsScreen/>:<LiveAppointments/>;
}
function SyntheticAppointmentsScreen() {
  const { t } = usePreview(); const [past,setPast] = useState(false);
  return <Page title={t.appointments}><Label kind="headline" accessibilityRole="header">{t.appointments}</Label><Row><Chip title={t.upcoming} selected={!past} onPress={() => setPast(false)} /><Chip title={t.past} selected={past} onPress={() => setPast(true)} /></Row><DataState>{previewAppointments.filter(a => past ? a.status === 'completed' : a.status === 'confirmed').map(appointment => <AppointmentCard key={appointment.id} id={appointment.id} />)}</DataState></Page>;
}
export function AppointmentCard({ id,details = false }: { id:string; details?:boolean }) {
  const { t,locale } = usePreview(); const appointment = previewAppointments.find(a => a.id === id);
  if (!appointment) return <Notice>{t.notFound}</Notice>;
  const provider = providers.find(p => p.id === appointment.providerId)!; const service = provider.services.find(s => s.id === appointment.serviceId)!;
  return <Panel><Row><Icon name="calendar" /><Label kind="small">{appointment.status === 'confirmed' ? t.confirmed : t.completed}</Label></Row><Label kind="title">{service.name[locale]}</Label><Label>{provider.name}</Label><Label kind="muted">{localDate(appointment.startsAt,locale,true)} · Europe/Nicosia</Label><Row style={{ justifyContent:'space-between' }}><Label>{money(service.priceCents,locale)}</Label><Label kind="small">{t.synthetic}</Label></Row>{details ? <><Notice>{t.appointmentDemo}</Notice><Action title={t.reschedule} disabled secondary /><Action title={t.cancel} disabled secondary /><Action title={t.rebook} href={`/business/${provider.id}`} /></> : <Action title={appointment.status === 'confirmed' ? t.manage : t.rebook} secondary href={appointment.status === 'confirmed' ? `/appointment/${id}` : `/business/${provider.id}`} />}</Panel>;
}
export function AppointmentDetail({ id }: { id:string }) { return useCatalogueMode()==='synthetic'?<SyntheticAppointmentDetail id={id}/>:<LiveAppointments id={id}/>; }
function SyntheticAppointmentDetail({id}:{id:string}){const {t}=usePreview();return <Page title={t.manage}><DataState><AppointmentCard id={id} details/></DataState></Page>;}
export function AssistantScreen() {
  return useCatalogueMode()==='synthetic'?<SyntheticAssistantScreen/>:<LiveAssistant/>;
}
function SyntheticAssistantScreen() {
  const { t } = usePreview(); const [message,setMessage] = useState(''); const [sent,setSent] = useState('');
  return <Page title={t.assistant}><Icon name="spark" size={40} /><Label kind="headline" accessibilityRole="header">{t.aiTitle}</Label><Label>{t.aiBody}</Label><Notice>{t.aiDisclaimer}</Notice><Row><Chip title={t.aiExample} onPress={() => setMessage(t.aiExample)} /><Chip title={t.aiGreeklish} onPress={() => setMessage(t.aiGreeklish)} /></Row><Field label={t.assistant} placeholder={t.aiPlaceholder} value={message} onChangeText={setMessage} maxLength={1000} multiline style={{ minHeight:110 }} /><Action title={t.aiSubmit} disabled={!message.trim()} onPress={() => { setSent(message); setMessage(''); }} /><DataState>{sent ? <><Panel><Label>{sent}</Label><Label>{t.aiReply}</Label><Label kind="small">{t.aiDisclaimer}</Label></Panel><ProviderCard provider={providers[0]!} /></> : null}</DataState></Page>;
}
export function ProfileScreen() { const { t } = usePreview();const {access}=useAuth();const mode=useCatalogueMode(); return <Page title={t.profile} synthetic={mode==='synthetic'}><View style={{ alignItems:'center',paddingVertical:24,gap:20 }}><Icon name="user" size={56} /><Label kind="headline" accessibilityRole="header">{access?.profile.displayName ?? t.guest}</Label><Label kind="muted">{access?t.authSignedIn:t.guestBody}</Label></View><Action title={t.authAccount} href="/account" />{access&&<Action title={t.authMemberships} href="/business-hub" secondary/>}{!access && <><Action title={t.login} href="/login" /><Action title={t.register} href="/register" secondary /></>}<Panel><Action title={t.favorites} href="/favorites" secondary icon="heart" /><Action title={t.settings} href="/settings" secondary icon="settings" /><Action title={t.privacy} href="/privacy" secondary /><Action title={t.support} href="/support" secondary /></Panel></Page>; }
export function SettingsScreen(){const {t}=usePreview();return useCatalogueMode()==='synthetic'?<SyntheticSettings/>:<Page title={t.settings} synthetic={false}><AccountSettings/></Page>;}
function SyntheticSettings() {
  const { t,locale,setLocale,theme,setTheme,state,setState,notifications,setNotifications,colors } = usePreview();
  return <Page title={t.settings}><Label kind="headline" accessibilityRole="header">{t.preferences}</Label><Panel><Label kind="title">{t.language}</Label><Row><Chip title="English" selected={locale === 'en'} onPress={() => setLocale('en')} /><Chip title="Ελληνικά" selected={locale === 'el'} onPress={() => setLocale('el')} /></Row><Label kind="title">{t.theme}</Label><Row><Chip title={t.light} selected={theme === 'light'} onPress={() => setTheme('light')} icon="sun" /><Chip title={t.dark} selected={theme === 'dark'} onPress={() => setTheme('dark')} icon="moon" /></Row><Row style={{ justifyContent:'space-between' }}><Label>{t.notifications}</Label><Switch accessibilityLabel={t.notifications} value={notifications} onValueChange={setNotifications} trackColor={{ false:colors.border,true:colors.accent }} /></Row><Label kind="muted">{t.notificationBody}</Label></Panel><Panel><Label kind="title">{t.previewControls}</Label><Label kind="muted">{t.demoNotice}</Label><Row>{(['content','loading','empty','error'] as const).map(value => <Chip key={value} title={t[value]} selected={state === value} onPress={() => setState(value)} />)}</Row><Action title={t.exploreAction} href="/explore" secondary /></Panel></Page>;
}
export { AuthScreen } from './auth';
export function InfoScreen({ support = false }: { support?:boolean }) { const { t } = usePreview();const {access}=useAuth(); return <Page title={support ? t.support : t.privacy} synthetic={false}><Label kind="title">{support ? t.support : t.privacy}</Label>{!support&&<Label>{t.privacyBody}</Label>}{support?<CustomerRequests/>:access?<NativePrivacyPanel key={access.profile.id} actor={access.profile.id}/>:<Action title={t.login} href="/login?next=%2Fprivacy"/>}<Action title={t.homeAction} href="/" secondary /></Page>; }
