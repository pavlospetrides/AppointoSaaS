import {useEffect,useRef,useState} from 'react';
import {Redirect} from 'expo-router';
import * as Linking from 'expo-linking';
import {loadOnboarding} from '@rantelio/api-client';
import type {OnboardingSnapshot} from '@rantelio/contracts';
import {Action,Chip,Label,Notice,Page,Panel,Row} from '../components/ui';
import {useAuth} from '../lib/auth-context';
import {authClient} from '../lib/auth-client';
import {usePreview} from '../lib/preview-context';
import {businessWebUrl} from './business-onboarding-model';
import {CustomerModeSwitch,useProfessionalMode} from './professional-resume';
import {onboardingCopy} from './business-onboarding-copy';

export function BusinessHubScreen(){
 const {access,loading,networkError,refresh}=useAuth(),{locale}=usePreview(),c=onboardingCopy[locale];const [selected,setSelected]=useState(''),[snapshot,setSnapshot]=useState<{key:string;value:OnboardingSnapshot}|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);const actor=access?.profile.id;useProfessionalMode(actor??'');const current=useRef(actor);useEffect(()=>{current.current=actor;},[actor]);
 const id=access?.memberships.some(m=>m.businessId===selected)?selected:access?.memberships[0]?.businessId??'';const member=access?.memberships.find(m=>m.businessId===id);const key=`${actor}:${id}`;
 useEffect(()=>{let active=true;if(id&&member?.role==='owner'&&authClient)void loadOnboarding(authClient,id).then(value=>{if(active&&current.current===actor){setSnapshot({key,value});setError(false);}},()=>{if(active)setError(true);});return()=>{active=false;};},[key,id,member?.role,actor,attempt]);
 if(loading)return <Page title={c.hub} synthetic={false}><Label>{c.loading}</Label></Page>;
 if(networkError)return <Page title={c.hub} synthetic={false}><Notice>{c.error}</Notice><Action title={c.retry} onPress={()=>void refresh()}/></Page>;
 if(!access)return <Redirect href="/login?next=%2Fbusiness-hub"/>;
 const state=snapshot?.key===key?snapshot.value:null;const web=businessWebUrl(`/dashboard/${id}`);const open=(path:string)=>{const url=businessWebUrl(path);if(url)void Linking.openURL(url).catch(()=>setError(true));};
 return <Page title={c.hub} synthetic={false}><Label kind="title">{c.hub}</Label><Label>{c.choose}</Label><Row>{access.memberships.map(m=><Chip key={m.businessId} title={m.businessName} selected={id===m.businessId} onPress={()=>{setSelected(m.businessId);setError(false);}}/>)}</Row>{member&&<Panel><Label kind="title">{member.businessName}</Label><Label>{member.role}</Label>{member.role==='owner'&&!state&&!error&&<Label>{c.loading}</Label>}{state&&<><Label>{c.status}: {state.business.status}</Label><Notice>{state.readiness.configurationReady?c.ready:c.resume}</Notice></>}{error&&<><Notice>{c.error}</Notice><Action title={c.retry} onPress={()=>setAttempt(v=>v+1)}/></>}{member.role==='owner'?<><Action title="My Rantelio Card" href={`/business-card?businessId=${id}`} secondary/><Action title={c.resume} href={`/onboarding?businessId=${id}`}/>{c.steps.slice(0,6).map((title,index)=><Action key={title} title={title} href={`/onboarding?businessId=${id}&step=${index+1}`} secondary/>)}</>:<Notice>{c.readOnly}</Notice>}<Notice>{c.handoff}</Notice>{web?<><Action title={c.appointments} onPress={()=>open(`/dashboard/${id}/calendar`)} secondary/><Action title={locale==='el'?'Υπηρεσίες επαγγελματιών':'Manage professional services'} onPress={()=>open(`/dashboard/${id}/staff`)} secondary/><Action title={c.web} onPress={()=>open(`/dashboard/${id}`)} secondary/></>:<Notice>{c.webUnavailable}</Notice>}</Panel>}<Action title={c.start} href="/onboarding" secondary/><CustomerModeSwitch actor={access.profile.id}/></Page>;
}
