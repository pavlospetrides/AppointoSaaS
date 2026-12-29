import {notifySuccess,operationSuccess} from '@rantelio/api-client/feedback';
import {createContext,use,useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {AppState} from 'react-native';
import {Redirect,useLocalSearchParams} from 'expo-router';
import {loadOnboarding,saveOnboardingOperation,BookingError} from '@rantelio/api-client';
import {operationalWorkspaceSchema,onboardingOperationSchema} from '@rantelio/contracts';
import type {OnboardingSnapshot,OperationalWorkspace,OnboardingOperation} from '@rantelio/contracts';
import {assertPersistedOperation} from '@rantelio/domain';
import {Action,Label,Notice,Page} from '../components/ui';
import {useAuth} from '../lib/auth-context';
import {authClient} from '../lib/auth-client';
import {bookingRequestKey,bookingStorage,bookingTransport} from '../lib/booking-client';
import {usePreview} from '../lib/preview-context';
import {useProfessionalMode} from './professional-resume';
type WorkspaceData={workspace:OperationalWorkspace;snapshot:OnboardingSnapshot|null};
type ContextValue=WorkspaceData&{businessId:string;actor:string;role:'owner'|'manager'|'staff';name:string;refresh:()=>Promise<WorkspaceData>;save:(action:OnboardingOperation['action'],id:string|null,definition:unknown)=>Promise<WorkspaceData>};
const Context=createContext<ContextValue|null>(null);
export const useBusinessWorkspace=()=>{const value=use(Context);if(!value)throw Error('Workspace required');return value;};
export function BusinessWorkspaceProvider({children}:{children:ReactNode}){
 const {businessId=''}=useLocalSearchParams<{businessId:string}>(),{access,loading,refresh:refreshAuth}=useAuth(),{locale}=usePreview(),el=locale==='el';
 const actor=access?.profile.id??'',member=access?.memberships.find(m=>m.businessId===businessId),scope=`${actor}:${businessId}:${member?.role}`,current=useRef(scope);
 useProfessionalMode(member?actor:'',member?businessId:undefined);
 useLayoutEffect(()=>{current.current=scope;},[scope]);
 const role=member?.role;
 const [record,setRecord]=useState<{scope:string;data:WorkspaceData}|null>(null),[error,setError]=useState(false);const generation=useRef(0);
 const refresh=useCallback(async()=>{
  if(!authClient||!actor||!role)throw new BookingError('FORBIDDEN');const request=++generation.current;
  const snapshot=role==='owner'?await loadOnboarding(authClient,businessId):null;
  const result=snapshot?null:await authClient.rpc('get_operational_workspace',{business:businessId});if(result?.error)throw new BookingError('FORBIDDEN');
  const data={snapshot,workspace:snapshot?.workspace??operationalWorkspaceSchema.parse(result?.data)};
  if(current.current!==scope)throw new BookingError('FORBIDDEN');if(request===generation.current){setRecord({scope,data});setError(false);}return data;
 },[actor,businessId,role,scope]);
 useEffect(()=>{let active=true;const generations=generation;void refresh().catch(()=>{if(active)setError(true);});const listener=AppState.addEventListener('change',value=>{if(value==='active'){void refreshAuth();void refresh().catch(()=>{if(active)setError(true);});}});return()=>{active=false;generations.current++;listener.remove();};},[refresh,refreshAuth]);
 const data=record?.scope===scope?record.data:null;
 async function save(action:OnboardingOperation['action'],id:string|null,definition:unknown){
  if(!authClient||!actor||!member||member.role==='staff')throw new BookingError('FORBIDDEN');
  const storageKey=`rantelio.workspace.operation.${actor}.${businessId}`;
  const execute=async()=>{
   if(current.current!==scope||await bookingTransport.verifyUser()!==actor)throw new BookingError('UNAUTHENTICATED');
   const prior=await bookingStorage.getItem(storageKey);
   const input=onboardingOperationSchema.parse({action,id,definition,businessId,expectedActorId:actor,requestId:bookingRequestKey()});
   let command=input;
   if(prior){const stored=onboardingOperationSchema.parse(JSON.parse(prior));if(JSON.stringify({...stored,requestId:''})!==JSON.stringify({...input,requestId:''}))throw Error(el?'Ανακτήστε πρώτα την εκκρεμή αποθήκευση με τα ίδια στοιχεία.':'Retry the pending save with the same values before changing it.');command=stored;}
   await bookingStorage.setItem(storageKey,JSON.stringify(command));
   let receipt;
   try{receipt=await saveOnboardingOperation(authClient!,command);}catch(e){if(e instanceof Error&&'definitive' in e&&e.definitive)await bookingStorage.removeItem(storageKey);throw e;}
   const authoritative=await refresh();assertPersistedOperation(command,receipt,authoritative.workspace,locale);
   if(current.current!==scope)throw new BookingError('FORBIDDEN');await bookingStorage.removeItem(storageKey);notifySuccess(operationSuccess(action,id),{actor,key:command.requestId});return authoritative;
  };
  return bookingStorage.withLock?bookingStorage.withLock(actor,execute):execute();
 }
 if(!access&&loading)return <Page title="Rantelio" synthetic={false}><Label>{el?'Φόρτωση…':'Loading…'}</Label></Page>;
 if(!access)return <Redirect href={`/login?next=${encodeURIComponent(`/workspace/${businessId}`)}`}/>;
 if(!member)return <Page title="Rantelio" synthetic={false}><Notice>{el?'Δεν έχετε πρόσβαση σε αυτή την επιχείρηση.':'You do not have access to this business.'}</Notice><Action title={el?'Οι επιχειρήσεις μου':'My businesses'} href="/business-hub"/></Page>;
 if(!data)return <Page title={member.businessName} synthetic={false}>{error?<><Notice>{el?'Αποτυχία φόρτωσης. Δοκιμάστε ξανά.':'Could not load your workspace. Retry.'}</Notice><Action title={el?'Επανάληψη':'Retry'} onPress={()=>void refresh().catch(()=>setError(true))}/></>:<Label>{el?'Φόρτωση…':'Loading…'}</Label>}</Page>;
 return <Context value={{...data,businessId,actor,role:member.role,name:member.businessName,refresh,save}}>{children}</Context>;
}
