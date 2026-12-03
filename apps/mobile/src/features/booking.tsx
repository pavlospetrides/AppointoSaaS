import { useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { canReview, createDraft, providers, sampleDates, sampleTimes, setService, setStaff, toReview } from '@rantelio/preview';
import { localDate, money } from '@rantelio/i18n';
import { usePreview } from '../lib/preview-context';
import { Action, Choice, Chip, DataState, Icon, Label, Notice, Page, Panel, photos, Row } from '../components/ui';
import {useCatalogueMode} from '../lib/catalogue-mode';
import {LiveBookingScreen} from './live-booking';

// Demo mode belongs in the URL too: web links can be followed before hydration.
export function BusinessScreen({ id }: { id:string }) {
  const { t,locale,colors,favorites,toggleFavorite,setDraft } = usePreview();
  const interactive=useSyncExternalStore(subscribeToHydration,()=>true,()=>false);
  const provider = providers.find(p => p.id === id);
  if (!provider) return <MissingBusiness />;
  return <Page title={provider.name}><DataState><Image source={photos[provider.image]} contentFit="cover" style={{ height:240,borderRadius:22 }} accessibilityLabel={t.illustrative} /><View style={{ gap:12 }}><Label kind="small" style={{ color:colors.accent }}>{t[provider.category]} · {t.synthetic}</Label><Label kind="headline" accessibilityRole="header">{provider.name}</Label><Row><Icon name="pin" size={18} /><Label kind="muted">{provider.area[locale]}</Label></Row><Label kind="small">{t.noReviews}</Label></View><Action title={t.chooseService} href={`/booking/${provider.id}/service?preview=synthetic`} icon="arrow" onPress={() => setDraft(createDraft(provider.id))} /><Action disabled={!interactive} title={favorites.includes(id) ? t.saved : t.save} secondary icon="heart" onPress={() => toggleFavorite(id)} /><Panel><Label kind="title" accessibilityRole="header">{t.about}</Label><Label>{provider.description[locale]}</Label></Panel><View style={{ gap:14 }}><Label kind="title" accessibilityRole="header">{t.services}</Label>{provider.services.map(service => <Panel key={service.id}><Row style={{ justifyContent:'space-between' }}><View style={{ flex:1 }}><Label style={{ fontWeight:'600' }}>{service.name[locale]}</Label><Label kind="muted">{service.minutes} {t.minutes}</Label></View><Label>{money(service.priceCents,locale)}</Label></Row></Panel>)}</View><View style={{ gap:14 }}><Label kind="title" accessibilityRole="header">{t.team}</Label>{provider.staff.map(person => <Panel key={person.id}><Label style={{ fontWeight:'600' }}>{person.name}</Label><Label kind="muted">{person.role[locale]}</Label></Panel>)}</View><Panel><Label kind="title">{t.location}</Label><Label>{t.addressDemo}</Label><Label kind="muted">{t.hours}</Label><Notice>{t.policy}</Notice></Panel></DataState></Page>;
}

export function BookingScreen({ id,step }: { id:string; step:'service' | 'staff' | 'time' | 'review' }) {
  return useCatalogueMode()==='synthetic'?<SyntheticBookingScreen id={id} step={step}/>:<LiveBookingScreen slug={id}/>;
}
function subscribeToHydration() { return () => {}; }
function SyntheticBookingScreen({ id,step }: { id:string; step:'service' | 'staff' | 'time' | 'review' }) {
  const { t,locale,draft:stored,setDraft,colors } = usePreview();
  // SSR choices must not accept input before their event handlers are mounted.
  const interactive = useSyncExternalStore(subscribeToHydration,() => true,() => false);
  const router = useRouter();
  const provider = providers.find(p => p.id === id);
  if (!provider) return <MissingBusiness />;
  const draft = stored.providerId === id ? stored : createDraft(id);
  const service = provider.services.find(s => s.id === draft.serviceId);
  const staff = provider.staff.find(s => s.id === draft.staffId);
  const review = toReview(draft);
  const title = { service:t.chooseService,staff:t.chooseStaff,time:t.chooseTime,review:t.review }[step];
  const incomplete = (step === 'staff' || step === 'time') && !service || step === 'time' && !draft.staffId;
  const stepIndex = ['service','staff','time','review'].indexOf(step);
  return <Page title={title}><Row style={{ justifyContent:'space-between' }}><Label kind="muted">{provider.name}</Label><Label kind="small" style={{ color:colors.accent }}>{stepIndex + 1} / 4</Label></Row><Label kind="title" accessibilityRole="header">{title}</Label><DataState>{incomplete ? <><Notice>{t.incomplete}</Notice><Action title={t.chooseService} href={`/booking/${id}/service?preview=synthetic`} /></> : <>{step === 'service' && <View accessibilityRole="radiogroup" style={{ gap:12 }}>{provider.services.map(item => <Choice key={item.id} disabled={!interactive} title={item.name[locale]} detail={`${item.minutes} ${t.minutes}`} price={money(item.priceCents,locale)} selected={draft.serviceId === item.id} onPress={() => setDraft(setService(draft,item.id))} />)}<Action title={t.continue} href={`/booking/${id}/staff?preview=synthetic`} disabled={!service} icon="arrow" /></View>}{step === 'staff' && <View accessibilityRole="radiogroup" style={{ gap:12 }}><Choice disabled={!interactive} title={t.anyStaff} detail={t.anyStaffBody} selected={draft.staffId === 'any'} onPress={() => setDraft(setStaff(draft,'any'))} />{provider.staff.filter(person => service?.staffIds.includes(person.id)).map(person => <Choice key={person.id} disabled={!interactive} title={person.name} detail={person.role[locale]} selected={draft.staffId === person.id} onPress={() => setDraft(setStaff(draft,person.id))} />)}<Action title={t.continue} href={`/booking/${id}/time?preview=synthetic`} disabled={!draft.staffId} icon="arrow" /></View>}{step === 'time' && <><Notice>{t.sampleAvailability}</Notice><Label style={{ fontWeight:'600' }}>{t.date}</Label><Row>{sampleDates.map(date => <Chip key={date} disabled={!interactive} title={localDate(date,locale)} selected={draft.date === date} onPress={() => setDraft({ ...draft,date,time:'' })} />)}</Row><Label style={{ fontWeight:'600' }}>{t.time} · Europe/Nicosia</Label>{draft.date ? <Row>{sampleTimes.map(time => <Chip key={time} disabled={!interactive} title={time} selected={draft.time === time} onPress={() => setDraft({ ...draft,time })} />)}</Row> : <Label kind="muted">{t.incomplete}</Label>}<Action title={t.reviewAction} href={`/booking/${id}/review?preview=synthetic`} disabled={!canReview(draft)} icon="arrow" /></>}{step === 'review' && (review ? <><Panel><Icon name="calendar" size={32} /><Label kind="title">{service?.name[locale]}</Label><Label>{provider.name} · {staff?.name ?? t.anyStaff}</Label><Label>{localDate(review.startsAt,locale,true)}</Label><Label kind="muted">{service?.minutes} {t.minutes} · Europe/Nicosia</Label><Label kind="headline">{money(review.priceCents,locale)}</Label><Label>{t.payment}</Label><Label style={{ fontWeight:'600' }}>{t.location}</Label><Label>{t.addressDemo}</Label><Notice>{t.policy}</Notice></Panel><Notice>{t.noBookingBody}</Notice><Action title={t.noBooking} disabled /><Action title={t.editSelection} href={`/booking/${id}/service?preview=synthetic`} secondary /><Action title={t.login} href="/login" secondary /></> : <><Notice>{t.incomplete}</Notice><Action title={t.chooseService} href={`/booking/${id}/service?preview=synthetic`} /></>)}</>}</DataState><Action title={t.back} secondary onPress={() => router.canGoBack() ? router.back() : router.replace(`/business/${id}?preview=synthetic`)} /></Page>;
}
export function MissingBusiness() { const { t } = usePreview(); return <Page title={t.notFound}><Panel><Label kind="title">{t.notFound}</Label><Label>{t.notFoundBody}</Label><Action title={t.exploreAction} href="/explore" /></Panel></Page>; }
