import {businessEditorPath} from '@rantelio/domain';
import {useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {bookingStorage} from '../lib/booking-client';
import {Redirect,useLocalSearchParams} from 'expo-router';
import {loadOnboarding} from '@rantelio/api-client';
import type {OnboardingSnapshot} from '@rantelio/contracts';
import {Action,Chip,Label,Notice,Page,Panel,Row} from '../components/ui';
import {useAuth} from '../lib/auth-context';
import {authClient} from '../lib/auth-client';
import {usePreview} from '../lib/preview-context';
import {CustomerModeSwitch,useProfessionalMode,professionalBusinessKey} from './professional-resume';
import {onboardingCopy} from './business-onboarding-copy';

export function BusinessHubScreen(){
 const {saved}=useLocalSearchParams<{saved?:string}>();
 const {access,loading,networkError,refresh}=useAuth(),{locale}=usePreview(),c=onboardingCopy[locale];const [selected,setSelected]=useState<{actor:string;id:string}|null>(null),[snapshot,setSnapshot]=useState<{key:string;value:OnboardingSnapshot}|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);const actor=access?.profile.id;useProfessionalMode(actor??'');const current=useRef(actor);useEffect(()=>{current.current=actor;},[actor]);
 useEffect(()=>{let active=true;if(actor)void bookingStorage.getItem(professionalBusinessKey(actor)).then(id=>{if(active)setSelected({actor,id:id??''});},()=>{});return()=>{active=false;};},[actor]);
 useEffect(()=>{const listener=AppState.addEventListener('change',state=>{if(state==='active')setAttempt(v=>v+1);});return()=>listener.remove();},[]);
 const preferred=selected&&selected.actor===actor?selected.id:'';const id=access?.memberships.some(m=>m.businessId===preferred)?preferred:access?.memberships.length===1?access.memberships[0]!.businessId:'';const member=access?.memberships.find(m=>m.businessId===id);const key=`${actor}:${id}`;
 useEffect(()=>{let active=true;if(id&&member?.role==='owner'&&authClient)void loadOnboarding(authClient,id).then(value=>{if(active&&current.current===actor){setSnapshot({key,value});setError(false);}},()=>{if(active)setError(true);});return()=>{active=false;};},[key,id,member?.role,actor,attempt]);
 if(loading&&!access)return <Page title={c.hub} synthetic={false}><Label>{c.loading}</Label></Page>;
 if(networkError&&!access)return <Page title={c.hub} synthetic={false}><Notice>{c.error}</Notice><Action title={c.retry} onPress={()=>void refresh()}/></Page>;
 if(!access)return <Redirect href="/login?next=%2Fbusiness-hub"/>;
 const state=snapshot?.key===key?snapshot.value:null;
 return <Page title={c.hub} synthetic={false}><Label kind="title">{c.hub}</Label>{saved&&<Notice>{c.saved}</Notice>}<Label>{c.choose}</Label><Row>{access.memberships.map(m=><Chip key={m.businessId} title={m.businessName} selected={id===m.businessId} onPress={()=>{setSelected({actor:access.profile.id,id:m.businessId});void bookingStorage.setItem(professionalBusinessKey(access.profile.id),m.businessId).catch(()=>setError(true));setError(false);}}/>)}</Row>{member&&<Panel><Label kind="title">{member.businessName}</Label><Label>{member.role}</Label>{member.role==='owner'&&!state&&!error&&<Label>{c.loading}</Label>}{state&&<><Label>{c.status}: {state.business.status}</Label><Notice>{state.readiness.configurationReady?c.ready:c.resume}</Notice></>}{error&&<><Notice>{c.error}</Notice><Action title={c.retry} onPress={()=>setAttempt(v=>v+1)}/></>}{member.role==='owner'?<><Action title={locale==='el'?'\u03a6\u03c9\u03c4\u03bf\u03b3\u03c1\u03b1\u03c6\u03af\u03b5\u03c2 \u03b5\u03c0\u03b9\u03c7\u03b5\u03af\u03c1\u03b7\u03c3\u03b7\u03c2':'Business photos'} href={`${businessEditorPath(id,'photos','native')}?returnTo=%2Fbusiness-hub`} secondary/><Action title="My Rantelio Card" href={`/business-card?businessId=${id}`} secondary/>{state?.business.status==='draft'&&<Action title={c.resume} href={`/onboarding?businessId=${id}`}/>}{c.steps.slice(0,6).map((title,index)=><Action key={title} title={title} href={`${businessEditorPath(id,['profile','location','services','staff','schedules','settings'][index]!,'native')}?returnTo=%2Fbusiness-hub`} secondary/>)}</>:<Notice>{c.readOnly}</Notice>}<Action title={locale==='el'?'Άνοιγμα χώρου επιχείρησης':'Open business workspace'} href={`/workspace/${id}`}/><Action title={c.appointments} href={`/workspace/${id}/calendar`} secondary/></Panel>}<Action title={c.start} href="/onboarding" secondary/><CustomerModeSwitch actor={access.profile.id}/></Page>;
}
