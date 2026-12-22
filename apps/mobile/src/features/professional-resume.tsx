import {useCallback,useEffect,useRef,useState} from 'react';
import {useFocusEffect,usePathname,useRouter} from 'expo-router';
import {getPostAuthDestination} from '@rantelio/api-client';
import {Action,Notice,Panel} from '../components/ui';
import {authClient} from '../lib/auth-client';
import {useAuth} from '../lib/auth-context';
import {bookingStorage} from '../lib/booking-client';
import {usePreview} from '../lib/preview-context';
import {onboardingCopy} from './business-onboarding-copy';

export const professionalBusinessKey=(actor:string)=>`rantelio.business.${actor}`;
export const professionalModeKey=(actor:string)=>`rantelio.mode.${actor}`;
/** Restore only the initial default entry. Explicit account/booking/recovery routes win. */
export function ProfessionalResumeBridge(){
 const path=usePathname(),router=useRouter(),{access,loading,recovery}=useAuth(),{locale}=usePreview(),c=onboardingCopy[locale];const initial=useRef(path),attempted=useRef('');const [error,setError]=useState(false),[attempt,setAttempt]=useState(0);const actor=access?.profile.id;
 useEffect(()=>{if(!actor){attempted.current='';return;}if(initial.current!=='/'||path!=='/'||loading||!actor||recovery||!authClient||attempted.current===actor)return;let active=true;void (async()=>{try{const mode=await bookingStorage.getItem(professionalModeKey(actor));if(!active)return;if(mode==='customer'){attempted.current=actor;return;}const destination=await getPostAuthDestination(authClient!,{expectedActorId:actor,mode});if(!active)return;attempted.current=actor;if(destination==='/business-hub'||destination.startsWith('/onboarding'))router.replace(destination);}catch{if(active)setError(true);}})();return()=>{active=false;};},[actor,path,loading,recovery,router,attempt]);
 return error?<Panel><Notice>{c.error}</Notice><Action title={c.retry} onPress={()=>{attempted.current='';setError(false);setAttempt(v=>v+1);}}/></Panel>:null;
}
export function CustomerModeSwitch({actor,disabled=false}:{actor:string;disabled?:boolean}){
 const router=useRouter(),{locale}=usePreview(),c=onboardingCopy[locale];const [error,setError]=useState(false),[busy,setBusy]=useState(false);
 return <><Action title={c.customer} secondary disabled={disabled||busy} onPress={()=>{setBusy(true);setError(false);void bookingStorage.setItem(professionalModeKey(actor),'customer').then(()=>{customerHome(router);},()=>setError(true)).finally(()=>setBusy(false));}}/>{error&&<Notice>{c.error}</Notice>}</>;
}
export function customerHome(router:ReturnType<typeof useRouter>){if(router.canGoBack())router.dismissAll();router.replace('/');}
export function useProfessionalMode(actor:string,businessId?:string){useFocusEffect(useCallback(()=>{if(actor)void Promise.all([bookingStorage.setItem(professionalModeKey(actor),'business'),...(businessId?[bookingStorage.setItem(professionalBusinessKey(actor),businessId)]:[])]).catch(()=>{});},[actor,businessId]));}
export async function savedModeDestination(actor:string,next?:unknown,recovery=false){
 const mode=await bookingStorage.getItem(professionalModeKey(actor));
 return getPostAuthDestination(authClient!,{expectedActorId:actor,next,recovery,mode});
}
