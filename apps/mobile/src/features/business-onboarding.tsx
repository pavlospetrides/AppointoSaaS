import {useCallback,useEffect,useRef,useState} from 'react';
import {Redirect,useLocalSearchParams,useRouter} from 'expo-router';
import * as Linking from 'expo-linking';
import {listPlatformCategories,loadOnboarding,saveOnboardingOperation,getBusinessSetupPreferences,saveBusinessSetupPreferences} from '@rantelio/api-client';
import {businessDraftSchema,onboardingOperationSchema} from '@rantelio/contracts';
import type {BusinessDraft,OnboardingSnapshot} from '@rantelio/contracts';
import {onboardingStep,onboardingError} from '@rantelio/domain';
import {Action,Chip,Field,Label,Notice,Page,Panel,Row} from '../components/ui';
import {useAuth} from '../lib/auth-context';
import {authClient} from '../lib/auth-client';
import {bookingRequestKey,bookingStorage} from '../lib/booking-client';
import {usePreview} from '../lib/preview-context';
import {onboardingCopy,recoveryCorruptCopy} from './business-onboarding-copy';
import {BookingFields,ProfileFields} from './business-onboarding-fields';
import {ServiceFields,StaffFields} from './business-onboarding-records';
import type {Category,Mutate} from './business-onboarding-fields';
import {CustomerModeSwitch,useProfessionalMode} from './professional-resume';
import {ReviewFields} from './business-onboarding-review';
import {ScheduleFields} from './business-onboarding-weekly';
import {businessWebUrl,profileDraft,restorePendingOperation} from './business-onboarding-model';
import type {PendingOperation} from './business-onboarding-model';

const operationLocks=new Map<string,Promise<unknown>>();
async function withOperationLock(actor:string,task:()=>Promise<void>){if(bookingStorage.withLock)return bookingStorage.withLock(actor,task);const previous=operationLocks.get(actor)??Promise.resolve(),next=previous.catch(()=>undefined).then(task);operationLocks.set(actor,next);try{await next;}finally{if(operationLocks.get(actor)===next)operationLocks.delete(actor);}}

export function OnboardingScreen(){
 const {access,loading,networkError,refresh}=useAuth();const {locale}=usePreview(),c=onboardingCopy[locale];
 const params=useLocalSearchParams<{businessId?:string;step?:string}>();
 // Keep an authorized in-flight save mounted through same-session token validation.
 if(loading&&(!access||!params.businessId))return <Page title={c.title} synthetic={false}><Label>{c.loading}</Label></Page>;
 if(networkError)return <Page title={c.title} synthetic={false}><Notice>{c.error}</Notice><Action title={c.retry} onPress={()=>void refresh()}/></Page>;
 if(!access)return <Redirect href="/login?next=%2Fonboarding"/>;
 const requested=typeof params.businessId==='string'?params.businessId:'';
 if(requested&&!access.memberships.some(m=>m.businessId===requested&&m.role==='owner'))return <Page title={c.title} synthetic={false}><Notice>{c.readOnly}</Notice><Action title={c.hub} href="/business-hub"/></Page>;
 return requested?<Wizard key={`${access.profile.id}:${requested}`} actor={access.profile.id} businessId={requested} requestedStep={Number(params.step)} sessionValidating={loading}/>:<Start key={access.profile.id}/>;
}
function Start(){
 const {access,refresh}=useAuth(),{locale}=usePreview(),c=onboardingCopy[locale],router=useRouter();
 const [categories,setCategories]=useState<Category[]>([]),[name,setName]=useState(''),[category,setCategory]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;const controller=new AbortController();if(authClient)void listPlatformCategories(authClient,controller.signal).then(result=>{if(!controller.signal.aborted){setCategories(result);setCategory(v=>v||result[0]?.id||'');}},()=>{if(!controller.signal.aborted)setError(true);});return()=>{alive.current=false;controller.abort();};},[attempt]);
 async function start(){if(lock.current||!authClient||!access)return;lock.current=true;setBusy(true);setError(false);try{const result=await authClient.rpc('begin_business_onboarding',{business_name:name.trim(),category});if(result.error||typeof result.data!=='string')throw Error('SAVE');await refresh();if(alive.current)router.replace(`/onboarding?businessId=${result.data}`);}catch{if(alive.current)setError(true);}finally{lock.current=false;if(alive.current)setBusy(false);}}
 return <Page title={c.title} synthetic={false}><Label kind="small">{c.step} 1 {c.of} 7</Label><Label kind="title">{c.steps[0]}</Label>{access?.memberships.filter(m=>m.role==='owner').map(m=><Action key={m.businessId} title={`${c.resume}: ${m.businessName}`} href={`/onboarding?businessId=${m.businessId}`} secondary/>)}<Field label={c.name} value={name} onChangeText={setName} maxLength={160} editable={!busy}/><Label>{c.category}</Label><Row>{categories.map(cat=><Chip key={cat.id} title={cat.name[locale]} selected={cat.id===category} disabled={busy} onPress={()=>setCategory(cat.id)}/>)}</Row>{error&&<Notice>{c.error}</Notice>}{!categories.length&&<Action title={c.retry} onPress={()=>{setError(false);setAttempt(v=>v+1);}} secondary/>}<Action title={c.start} disabled={busy||!name.trim()||!category} onPress={()=>void start()}/>{access&&<CustomerModeSwitch actor={access.profile.id}/>}</Page>;
}
function Wizard({actor,businessId,requestedStep,sessionValidating}:{actor:string;businessId:string;requestedStep:number;sessionValidating:boolean}){
 useProfessionalMode(actor);
 const {locale}=usePreview(),c=onboardingCopy[locale],{access,refresh}=useAuth(),router=useRouter();
 const [scheduleVersion,setScheduleVersion]=useState(0),[initialized,setInitialized]=useState(false);const initialStep=useRef(requestedStep);
 const [detail,setDetail]=useState(''),[mode,setMode]=useState<'solo'|'team'|undefined>();
 const [snapshot,setSnapshot]=useState<OnboardingSnapshot|null>(null),[categories,setCategories]=useState<Category[]>([]),[step,setStep]=useState(Number.isInteger(requestedStep)&&requestedStep>=1&&requestedStep<=7?requestedStep:1),[version,setVersion]=useState(0),[saving,setBusy]=useState(false),[error,setError]=useState(false),[message,setMessage]=useState(''),[pending,setPending]=useState<PendingOperation|null>(null),[attempt,setAttempt]=useState(0),[corrupt,setCorrupt]=useState(false);
 const busy=saving||sessionValidating;
 const actorRef=useRef(access?.profile.id);useEffect(()=>{actorRef.current=access?.profile.id;},[access?.profile.id]);const alive=useRef(true),lock=useRef(false),loadGeneration=useRef(0),saveRef=useRef<()=>Promise<void>>(async()=>{});const pendingKey=`rantelio.booking.v1.onboarding.${actor}.${businessId}`;
 const current=()=>{if(!alive.current||actorRef.current!==actor||!authClient)throw Error('STALE_ACTOR');return authClient;};
 const load=useCallback(async()=>{if(!authClient)throw Error('UNAVAILABLE');const generation=++loadGeneration.current;const result=await loadOnboarding(authClient,businessId);let preferenceMode:'solo'|'team'|undefined;try{const preferences=await getBusinessSetupPreferences(authClient,businessId);preferenceMode=preferences.teamMode??undefined;}catch{/* Optional preferences never fabricate a saved result. */}if(alive.current&&actorRef.current===actor&&generation===loadGeneration.current){setSnapshot(result);setMode(preferenceMode);setVersion(v=>v+1);}return result;},[actor,businessId]);
 useEffect(()=>{alive.current=true;let active=true;void (async()=>{try{if(!authClient)throw Error('UNAVAILABLE');const [result,groups,raw]=await Promise.all([load(),listPlatformCategories(authClient),bookingStorage.getItem(pendingKey)]);if(active&&actorRef.current===actor){const restored=restorePendingOperation(raw,actor,businessId);setCategories(groups);setPending(restored);setCorrupt(raw!==null&&!restored);const requested=initialStep.current;const recoveryStep=restored?{service:3,staff:4,exception:5,schedules:5,settings:6}[restored.action]:null;setStep(recoveryStep??(Number.isInteger(requested)&&requested>=1&&requested<=7?requested:onboardingStep(result.business,result.workspace)));setError(false);setInitialized(true);}}catch{if(active)setError(true);}})();return()=>{active=false;alive.current=false;};},[actor,businessId,pendingKey,load,attempt]);
 useEffect(()=>{let active=true;if(Number.isInteger(requestedStep)&&requestedStep>=1&&requestedStep<=7)queueMicrotask(()=>{if(active)setStep(requestedStep);});return()=>{active=false;};},[requestedStep]);
 const move=(next:number)=>{setStep(next);router.setParams({step:String(next)});};
 async function verify(){const client=current(),result=await client.auth.getUser();if(result.error||result.data.user?.id!==actor||!result.data.user.email_confirmed_at)throw Error('STALE_ACTOR');current();return client;}
 async function replayUnlocked(operation:PendingOperation){const client=await verify();const command=onboardingOperationSchema.parse({businessId,expectedActorId:actor,requestId:operation.requestId,action:operation.action,id:operation.id,definition:operation.definition});try{await saveOnboardingOperation(client,command);}catch(error){if(error instanceof Error&&['ONBOARDING_VALIDATION','RESERVATION_CONFLICT'].includes(error.message)){await clearOwnPending(operation);}throw error;}current();await load();if(operation.action==='schedules')setScheduleVersion(v=>v+1);await clearOwnPending(operation);if(alive.current)setMessage(c.saved);}
 async function clearOwnPending(operation:PendingOperation){const raw=await bookingStorage.getItem(pendingKey),saved=restorePendingOperation(raw,actor,businessId);if(saved?.requestId===operation.requestId){await bookingStorage.removeItem(pendingKey);if(alive.current)setPending(null);}else if(alive.current){setPending(saved);setCorrupt(raw!==null&&!saved);}}
 async function replay(operation:PendingOperation){await withOperationLock(actor,()=>replayUnlocked(operation));}
 const mutate:Mutate=async(action,id,definition)=>{if(pending||corrupt)throw Error('PENDING_OPERATION');const operation={actor,business:businessId,requestId:bookingRequestKey(),action,id,definition};onboardingOperationSchema.parse({businessId,expectedActorId:actor,requestId:operation.requestId,action,id,definition});const task=async()=>{const existing=await bookingStorage.getItem(pendingKey);if(existing!==null){const restored=restorePendingOperation(existing,actor,businessId);setPending(restored);setCorrupt(!restored);throw Error('PENDING_OPERATION');}await bookingStorage.setItem(pendingKey,JSON.stringify(operation));setPending(operation);await replayUnlocked(operation);};await withOperationLock(actor,task);};
 async function run(task:()=>Promise<void>,after?:()=>void){if(lock.current||sessionValidating)return;lock.current=true;setBusy(true);setError(false);setDetail('');setMessage('');try{await task();current();after?.();}catch(failure){if(alive.current&&actorRef.current===actor){setError(true);setDetail(onboardingError(failure,locale));}}finally{lock.current=false;if(alive.current)setBusy(false);}}
 const saveProfile=async(draft:BusinessDraft)=>{const client=await verify();const result=await client.rpc('save_business_profile',{business:businessId,profile:businessDraftSchema.parse(draft)});if(result.error)throw Error('SAVE');await load();current();setMessage(c.saved);};
 const removeException=async(id:string,kind:'location'|'staff')=>{const client=await verify();const result=await client.rpc('remove_operational_exception',{business:businessId,exception:id,kind});if(result.error)throw Error('SAVE');await load();current();setMessage(c.saved);};
 const openWeb=async(path:string)=>{const url=businessWebUrl(path);if(!url)throw Error('NO_WEB_URL');await Linking.openURL(url);};
 const submit=async()=>{const result=await load();if(!result.readiness.profileReady||!result.readiness.configurationReady)throw Error('INCOMPLETE');const client=await verify();const publication=await client.rpc('request_business_publication',{business:businessId});if(publication.error){const reconciled=await load();if(reconciled.business.status!=='pending')throw Error('SAVE');}await load();await refresh();setMessage(c.pending);};
 if(!snapshot||!initialized)return <Page title={c.title} synthetic={false}><Notice>{error?c.error:c.loading}</Notice>{error&&<Action title={c.retry} onPress={()=>setAttempt(v=>v+1)}/>}</Page>;
 const {business,workspace:data}=snapshot;const profileReadOnly=step<=2&&business.status!=='draft';const shared={c,busy:busy||Boolean(pending)||corrupt,saveRef,data,mutate,locale,run:(task:()=>Promise<void>)=>void run(task)};const draft=profileDraft(business);
 return <Page title={c.title} synthetic={false}><Label kind="small">{c.step} {step} {c.of} 7</Label><Row>{c.steps.map((title,index)=><Chip key={title} title={String(index+1)} selected={step===index+1} disabled={busy||Boolean(pending)||corrupt} onPress={()=>{setError(false);setMessage('');move(index+1);}}/>)}</Row><Label kind="title">{c.steps[step-1]}</Label>{corrupt&&<Notice>{recoveryCorruptCopy[locale]}</Notice>}{pending&&<Panel><Notice>{c.pendingSave}</Notice><Action title={c.retryPending} disabled={busy} onPress={()=>void run(()=>replay(pending))}/></Panel>}{error&&<Label accessibilityRole="alert">{detail||c.error}</Label>}{message&&<Label accessibilityLiveRegion="polite">{message}</Label>}
 <Panel><Label>{business.name}</Label><Label kind="small">{c.status}: {business.status}</Label></Panel>
 {profileReadOnly&&<Panel><Notice>{locale==='el'?'Για αλλαγή δημοσιευμένων στοιχείων ή τοποθεσίας, μεταβείτε στον web editor, αναιρέστε τη δημοσίευση και υποβάλετε ξανά για έγκριση. Τα εκκρεμή προφίλ ακολουθούν τη διαδικασία ελέγχου.':'Unpublish from the web profile editor before changing published profile/location details, then submit for approval again. Pending profiles follow the existing review process.'}</Notice><Notice>{c.handoff}</Notice><Action title={c.web} secondary disabled={busy||!businessWebUrl(`/dashboard/${businessId}/profile`)} onPress={()=>void run(()=>openWeb(`/dashboard/${businessId}/profile`))}/></Panel>}
 {step<=2&&!profileReadOnly&&<ProfileFields key={`${step}:${version}`} {...shared} initial={draft} businessId={businessId} locationOnly={step===2} categories={categories} locale={locale} save={saveProfile}/>}
 {step===3&&<ServiceFields key={version} {...shared} business={business}/>}
 {step===4&&<StaffFields key={version} {...shared} actor={actor} mode={mode} onMode={async next=>{const client=await verify();await saveBusinessSetupPreferences(client,businessId,actor,{teamMode:next});current();setMode(next);}}/>}
 {step===5&&<ScheduleFields key={scheduleVersion} {...shared} actor={actor} mode={mode} removeException={removeException} run={task=>void run(task)}/>}
 {step===6&&<BookingFields key={version} {...shared}/>}
 {step===7&&<ReviewFields actor={actor} snapshot={snapshot} locale={locale} c={c} busy={busy||Boolean(pending)||corrupt} edit={move} submit={()=>void run(submit)} preview={()=>void run(()=>openWeb(`/dashboard/${businessId}/preview`))} refresh={load}/>}
 <Row>{step>1&&<Action title={c.back} secondary disabled={busy||Boolean(pending)||corrupt} onPress={()=>move(step-1)}/>}{step<7&&step!==3&&step!==4&&!profileReadOnly&&<Action title={c.save} secondary disabled={busy||Boolean(pending)||corrupt} onPress={()=>void run(()=>saveRef.current())}/>}{step<7&&<Action title={profileReadOnly?(locale==='el'?'\u03a3\u03c5\u03bd\u03ad\u03c7\u03b5\u03b9\u03b1':'Continue'):c.next} disabled={busy||Boolean(pending)||corrupt} onPress={()=>void run(profileReadOnly?async()=>{}:()=>saveRef.current(),()=>move(Math.min(7,step+1)))}/>}</Row><Action title={c.exit} secondary disabled={busy||Boolean(pending)||corrupt} onPress={()=>void run(step===7||profileReadOnly?async()=>{}:()=>saveRef.current(),()=>router.replace('/business-hub'))}/><CustomerModeSwitch actor={actor} disabled={busy}/>
 </Page>;
}
