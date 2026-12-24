import {nativeDiagnostic} from '../lib/native-diagnostics';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useFocusEffect,usePathname,useRouter} from 'expo-router';
import {getPostAuthDestination} from '@rantelio/api-client';
import {Action,Notice,Panel} from '../components/ui';
import {authClient} from '../lib/auth-client';
import {useAuth} from '../lib/auth-context';
import {bookingStorage} from '../lib/booking-client';
import {usePreview} from '../lib/preview-context';
import {onboardingCopy} from './business-onboarding-copy';
import {intentionalNavigation,modeTicket,modeTicketCurrent,writeNativeMode,professionalModeKey} from '../lib/native-mode';
export {professionalBusinessKey,professionalModeKey} from '../lib/native-mode';

/** Restore only the initial default entry. Explicit account/booking/recovery routes win. */
export function ProfessionalResumeBridge(){
 const path=usePathname(),router=useRouter(),{access,loading,recovery}=useAuth(),{locale}=usePreview(),c=onboardingCopy[locale];const initial=useRef(path),attempted=useRef('');const [error,setError]=useState(false),[attempt,setAttempt]=useState(0);const actor=access?.profile.id;
 useLayoutEffect(()=>{intentionalNavigation('route');},[path]);
 useEffect(()=>{if(!actor){attempted.current='';return;}if(initial.current!=='/'||path!=='/'||loading||!actor||recovery||!authClient||attempted.current===actor)return;let active=true;const ticket=modeTicket();void (async()=>{try{const mode=await bookingStorage.getItem(professionalModeKey(actor));if(!active||!modeTicketCurrent(ticket,actor))return;if(mode==='customer'){attempted.current=actor;return;}const destination=await getPostAuthDestination(authClient!,{expectedActorId:actor,mode});if(!active||!modeTicketCurrent(ticket,actor))return;attempted.current=actor;if(destination==='/business-hub'||destination.startsWith('/onboarding')){nativeDiagnostic('redirect',{reason:'professional-resume'});router.replace(destination);}}catch{if(active)setError(true);}})();return()=>{active=false;};},[actor,path,loading,recovery,router,attempt]);
 return error?<Panel><Notice>{c.error}</Notice><Action title={c.retry} onPress={()=>{attempted.current='';setError(false);setAttempt(v=>v+1);}}/></Panel>:null;
}
export function CustomerModeSwitch({actor,disabled=false,title}:{actor:string;disabled?:boolean;title?:string}){
 const router=useRouter(),{locale}=usePreview(),c=onboardingCopy[locale];const [error,setError]=useState(false),[busy,setBusy]=useState(false);
 const currentActor=useRef(actor);useLayoutEffect(()=>{currentActor.current=actor;},[actor]);
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[actor]);
 return <><Action title={title??c.customer} secondary disabled={disabled||busy} onPress={()=>{intentionalNavigation('customer-mode');setBusy(true);setError(false);void writeNativeMode(bookingStorage,actor,'customer',()=>alive.current&&currentActor.current===actor).then(saved=>{if(saved)customerHome(router);},()=>{if(alive.current)setError(true);}).finally(()=>{if(alive.current)setBusy(false);});}}/>{error&&<Notice>{c.error}</Notice>}</>;
}
export function customerHome(router:ReturnType<typeof useRouter>){intentionalNavigation('customer-home');if(router.canGoBack())router.dismissAll();router.replace('/');}
export function useProfessionalMode(actor:string,businessId?:string){useFocusEffect(useCallback(()=>{let focused=true;if(actor)void writeNativeMode(bookingStorage,actor,'business',()=>focused,businessId).catch(()=>nativeDiagnostic('mode-failed',{mode:'business',reason:'storage-unavailable'}));return()=>{focused=false;};},[actor,businessId]));}
export async function savedModeDestination(actor:string,next?:unknown,recovery=false){
 const ticket=modeTicket(),mode=await bookingStorage.getItem(professionalModeKey(actor));
 const destination=await getPostAuthDestination(authClient!,{expectedActorId:actor,next,recovery,mode});if(!modeTicketCurrent(ticket,actor))throw Error('authNetwork');return destination;
}
