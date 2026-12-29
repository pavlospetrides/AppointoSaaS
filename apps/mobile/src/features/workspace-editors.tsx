import {businessEditCopy} from '@rantelio/i18n';
import {notifySuccess,notifyFailure} from '@rantelio/api-client/feedback';
import {useEffect,useRef,useState} from 'react';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {listPlatformCategories} from '@rantelio/api-client';
import {businessEditorReturn,canEditBusiness,hasImmediateBusinessEdits,prepareProfile,profileSaveMatches,onboardingError} from '@rantelio/domain';
import type {BusinessDraft,OnboardingSnapshot} from '@rantelio/contracts';
import {Action,Label,Notice,Page} from '../components/ui';
import {authClient} from '../lib/auth-client';
import {bookingStorage,bookingTransport} from '../lib/booking-client';
import {usePreview} from '../lib/preview-context';
import {useBusinessWorkspace} from './workspace-context';
import {workspaceCopy} from './workspace-copy';
import {EditorDrafts,restoreEditorDrafts,useDraftFlush} from './onboarding-drafts';
import {WorkspaceManagerEditor} from './workspace-manager';
import {ServiceFields} from './business-onboarding-records';
import {ProfileFields,BookingFields} from './business-onboarding-fields';
import type {Category,Mutate} from './business-onboarding-fields';
import {ScheduleFields} from './business-onboarding-weekly';
import {PhotoFields} from './business-onboarding-photo';
import {onboardingCopy} from './business-onboarding-copy';
import {profileDraft} from './business-onboarding-model';
export function WorkspaceEditor(){
 const ws=useBusinessWorkspace(),{section='profile'}=useLocalSearchParams<{section:string}>(),{locale}=usePreview(),c=workspaceCopy[locale];
 const key=`rantelio.workspace.editors.${ws.actor}.${ws.businessId}.${section}`,[drafts,setDrafts]=useState<{key:string;values:Record<string,unknown>}|null>(null),[error,setError]=useState(false);
 useEffect(()=>{let active=true;void bookingStorage.getItem(key).then(raw=>{if(active)setDrafts({key,values:restoreEditorDrafts(raw)});}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[key]);
 if(ws.role==='manager'&&(section==='services'||section==='schedules'))return <WorkspaceManagerEditor section={section}/>;
 if(!ws.snapshot||ws.role!=='owner')return <Page title={c.more} synthetic={false}><Notice>{c.readOnly}</Notice></Page>;
 if(!drafts||drafts.key!==key)return <Page title={c.more} synthetic={false}>{error?<Notice>{c.error}</Notice>:<Label>{c.loading}</Label>}</Page>;
 return <EditorDrafts key={key} storageKey={key} initial={drafts.values}><WorkspaceEditorBody section={section} snapshot={ws.snapshot}/></EditorDrafts>;
}
function WorkspaceEditorBody({section,snapshot}:{section:string;snapshot:OnboardingSnapshot}){
 const router=useRouter(),{returnTo}=useLocalSearchParams<{returnTo?:string}>(),ws=useBusinessWorkspace(),{locale}=usePreview(),c=workspaceCopy[locale],o=onboardingCopy[locale],saveRef=useRef<(complete?:boolean)=>Promise<void>>(async()=>{}),flush=useDraftFlush(),lock=useRef(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[categories,setCategories]=useState<Category[]>([]),b=snapshot.business;
 useEffect(()=>{if(authClient)void listPlatformCategories(authClient).then(setCategories,()=>setMessage(c.error));},[c.error]);
 const leave=()=>router.replace(`${businessEditorReturn(ws.businessId,returnTo,'native')}?saved=${encodeURIComponent(section)}`);
 const run=async(task:()=>Promise<void>,finish=false)=>{if(lock.current)return;lock.current=true;setBusy(true);setMessage('');try{await flush();await task();setMessage(c.saved);if(finish)leave();}catch(error){setMessage(onboardingError(error,locale));notifyFailure({actor:ws.actor,onRetry:()=>void run(task,finish)});}finally{lock.current=false;setBusy(false);}};
 const mutate:Mutate=async(action,id,definition)=>{await ws.save(action,id,definition);};
 const saveProfile=async(draft:BusinessDraft)=>{
  if(!authClient||await bookingTransport.verifyUser()!==ws.actor)throw Error('UNAUTHENTICATED');
  const intended=prepareProfile(draft,ws.businessId,locale),result=await authClient.rpc('save_business_profile',{business:ws.businessId,profile:intended});if(result.error)throw Error(result.error.message);
  const actual=await ws.refresh();if(!actual.snapshot||profileSaveMatches(intended,profileDraft(actual.snapshot.business)))throw Error('PROFILE_RECONCILIATION');notifySuccess('changesSaved',{actor:ws.actor});
 };
 const removeException=async(id:string,kind:'location'|'staff')=>{if(!authClient||await bookingTransport.verifyUser()!==ws.actor)throw Error('FORBIDDEN');const response=await authClient.rpc('remove_operational_exception',{business:ws.businessId,exception:id,kind});if(response.error)throw Error(response.error.message);const current=await ws.refresh();if([...current.workspace.closures,...current.workspace.timeOff].some(e=>e.id===id))throw Error('RECONCILIATION');notifySuccess('hoursUpdated',{actor:ws.actor});};
 const shared={data:ws.workspace,c:o,busy,saveRef,locale,mutate,run:(task:()=>Promise<void>)=>void run(task)};
 const refreshSnapshot=async()=>{const result=await ws.refresh();if(!result.snapshot)throw Error('FORBIDDEN');return result.snapshot;};
 const title=section==='location'?o.steps[1]:c[section as 'services'|'profile'|'schedules'|'settings'|'photos']??c.more;
 return <Page title={title} synthetic={false}>{Boolean(message)&&<Notice>{message}</Notice>}{b.status==='published'&&<Notice>{hasImmediateBusinessEdits(b)?businessEditCopy[locale].immediate:locale==='el'?'Η επιχείρηση παραμένει δημοσιευμένη. Οι αλλαγές προφίλ και νέες φωτογραφίες ελέγχονται πριν γίνουν δημόσιες.':'Your business stays published. Profile changes and new photos are reviewed before becoming public.'}</Notice>}{b.pendingProfileRevision&&<Notice>{hasImmediateBusinessEdits(b)?businessEditCopy[locale].draft:locale==='el'?'Αποθηκευμένες αλλαγές προς έλεγχο':'Saved profile changes await review'}</Notice>}
 {(section==='profile'||section==='location')&&(canEditBusiness(b)?<ProfileFields {...shared} businessId={b.id} initial={profileDraft(b)} locationOnly={section==='location'} categories={categories} save={saveProfile}/>:<Notice>{locale==='el'?'Η επεξεργασία δεν είναι διαθέσιμη για την τρέχουσα κατάσταση ή εγκατάσταση.':'Editing is unavailable for the current publication state or installation.'}</Notice>)}
 {section==='services'&&<ServiceFields {...shared} business={b}/>}{section==='schedules'&&<ScheduleFields {...shared} actor={ws.actor} removeException={removeException}/>}{section==='settings'&&<BookingFields {...shared}/>}
 {(section==='photos'||section==='profile')&&<><PhotoFields actor={ws.actor} business={b} locale={locale} refresh={refreshSnapshot} disabled={busy}/><PhotoFields mediaKind="cover" actor={ws.actor} business={b} locale={locale} refresh={refreshSnapshot} disabled={busy}/></>}
 {section==='photos'&&<Action title={locale==='el'?'\u03a4\u03ad\u03bb\u03bf\u03c2':'Done'} secondary disabled={busy} onPress={()=>router.replace(businessEditorReturn(ws.businessId,returnTo,'native'))}/>}
 {section!=='photos'&&(section!=='profile'&&section!=='location'||canEditBusiness(b))&&<Action title={c.save} disabled={busy} onPress={()=>void run(()=>saveRef.current(),true)}/>}
 </Page>;
}
