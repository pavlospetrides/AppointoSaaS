import {useEffect,useRef,useState} from 'react';
import type {MutableRefObject} from 'react';
import {Platform,Pressable} from 'react-native';
import {Image} from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import type {OwnerBusiness} from '@rantelio/contracts';
import {Action,Label,Notice,Panel,Row} from './onboarding-ui';
import {authClient} from '../lib/auth-client';
import {businessWebUrl} from './business-onboarding-model';
import {prepareBusinessPhoto} from './prepare-business-photo';
import type {PreparedPhoto} from './prepare-business-photo';
type Props={actor:string;business:OwnerBusiness;locale:'en'|'el';refresh:()=>Promise<unknown>;professional?:{id:string|null;name:string};saveRef?:MutableRefObject<(id:string)=>Promise<boolean>>;disabled?:boolean};
const messages:Record<string,[string,string]>={
 UNAVAILABLE:['Upload needs an approved reachable HTTPS API origin. Skip or discard this optional photo.','Η μεταφόρτωση χρειάζεται εγκεκριμένο HTTPS API. Μπορείτε να παραλείψετε τη φωτογραφία.'],
 INVALID_IMAGE:['Choose JPEG, PNG, WebP or supported HEIC/HEIF.','Επιλέξτε JPEG, PNG, WebP ή υποστηριζόμενη HEIC/HEIF.'],
 CONVERSION:['Photo decoding or conversion failed. Choose another photo.','Η μετατροπή απέτυχε. Επιλέξτε άλλη φωτογραφία.'],
 TOO_LARGE:['Photo exceeds the safe size limit. Choose a smaller photo.','Η φωτογραφία υπερβαίνει το όριο μεγέθους. Επιλέξτε μικρότερη.'],
 FORBIDDEN:['Owner session could not be verified. Sign in again.','Η σύνδεση ιδιοκτήτη δεν επιβεβαιώθηκε. Συνδεθείτε ξανά.'],
 NETWORK:['Could not reach the API. Check your connection and retry.','Δεν έγινε σύνδεση με το API. Ελέγξτε τη σύνδεση και δοκιμάστε ξανά.'],
 SERVER:['Server did not confirm the photo. Retry; selection is preserved.','Ο διακομιστής δεν επιβεβαίωσε τη φωτογραφία. Δοκιμάστε ξανά.'],
 SCHEMA_REQUIRED:['Professional photos need the separately approved SQL migration. Save without a photo for now.','Οι φωτογραφίες επαγγελματιών χρειάζονται την εγκεκριμένη SQL. Αποθηκεύστε χωρίς φωτογραφία προς το παρόν.'],
 SAVE_FIRST:['Save the professional first, then upload this photo.','Αποθηκεύστε πρώτα τον επαγγελματία και έπειτα τη φωτογραφία.'],
};
export function PhotoFields({business,locale,refresh,actor,professional,saveRef,disabled=false}:Props){
 const alive=useRef(true),working=useRef(false),selection=useRef<PreparedPhoto|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[actor]);
 const el=locale==='el',kind=professional?'professional':'logo',saved=business.media.find(m=>m.kind===kind&&(!professional||m.staffId===professional.id));
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[picked,setPicked]=useState<PreparedPhoto|null>(null),[headers,setHeaders]=useState<Record<string,string>|undefined>();
 useEffect(()=>{let mounted=true;void authClient?.auth.getSession().then(result=>{if(mounted&&result.data.session?.user.id===actor)setHeaders({Authorization:`Bearer ${result.data.session.access_token}`});});return()=>{mounted=false;};},[saved?.id,actor]);
 const credentials=async()=>{if(!alive.current)throw Error('FORBIDDEN');const verified=await authClient?.auth.getUser();if(!alive.current||verified?.error||verified?.data.user?.id!==actor)throw Error('FORBIDDEN');const result=await authClient?.auth.getSession();if(!alive.current||!result?.data.session||result.data.session.user.id!==actor)throw Error('FORBIDDEN');return {Authorization:`Bearer ${result.data.session.access_token}`};};
 const request=async(init:RequestInit)=>{const url=businessWebUrl('/api/business-media');if(!url)throw Error('UNAVAILABLE');let response:Response;try{response=await fetch(url,init);}catch{throw Error('NETWORK');}if(!response.ok){const body=await response.json().catch(()=>({}));throw Error(response.status===401||response.status===403?'FORBIDDEN':response.status===413?'TOO_LARGE':body.error==='INVALID_IMAGE'?'INVALID_IMAGE':body.error==='SCHEMA_REQUIRED'?'SCHEMA_REQUIRED':'SERVER');}return response;};
 const canonical=(result:unknown)=>{const value=result as {business?:OwnerBusiness}|OwnerBusiness|undefined;return value&&('business' in value?value.business:value as OwnerBusiness);};
 const upload=async(id=professional?.id)=>{const asset=selection.current;if(!asset)return;if(!businessWebUrl('/api/business-media'))throw Error('UNAVAILABLE');if(professional&&!id)throw Error('SAVE_FIRST');
  const form=new FormData();form.append('businessId',business.id);form.append('kind',kind);form.append('expectedActorId',actor);if(professional)form.append('staffId',id!);
  if(Platform.OS==='web'){const file=await(await fetch(asset.uri)).blob();form.append('file',file,asset.fileName);}else form.append('file',{uri:asset.uri,type:asset.mimeType,name:asset.fileName} as unknown as Blob);
  const response=await request({method:'POST',headers:await credentials(),body:form}),receipt=await response.json() as {id?:string},current=canonical(await refresh());
  if(!alive.current)return;if(!receipt.id||!current?.media.some(m=>m.id===receipt.id&&m.kind===kind&&(!professional||m.staffId===id)))throw Error('SERVER');selection.current=null;setPicked(null);
 };
 const run=async(task:()=>Promise<void>)=>{if(working.current)return false;working.current=true;setBusy(true);setError('');try{await task();return true;}catch(error){if(alive.current)setError(error instanceof Error&&error.message in messages?error.message:'SERVER');return false;}finally{working.current=false;if(alive.current)setBusy(false);}};
 useEffect(()=>{if(saveRef)saveRef.current=id=>selection.current?run(()=>upload(id)):Promise.resolve(true);});
 const choose=()=>run(async()=>{const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:false,quality:1,preferredAssetRepresentationMode:ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible});if(!alive.current||result.canceled||!result.assets[0])return;const photo=await prepareBusinessPhoto(result.assets[0]);if(alive.current){selection.current=photo;setPicked(photo);}});
 const canEdit=business.status==='draft',unavailable=!businessWebUrl('/api/business-media'),uri=picked?.uri??(saved?businessWebUrl(`/api/business-media/${saved.id}`):null),label=professional?(el?'Φωτογραφία επαγγελματία (προαιρετική)':'Professional photo (optional)'):(el?'Λογότυπο (προαιρετικό)':'Business logo (optional)');
 return <Panel><Label kind="title">{label}</Label><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy||disabled||!canEdit} onPress={()=>void choose()} style={{width:100,height:100,borderRadius:professional?50:16,overflow:'hidden',alignItems:'center',justifyContent:'center'}}>{uri?<Image source={{uri,headers:picked?undefined:headers}} style={{width:100,height:100}} contentFit={professional?'cover':'contain'}/>:<Label kind="title">{(professional?.name||business.name).split(/\s+/).slice(0,2).map(s=>s[0]).join('')}</Label>}</Pressable><Label kind="small">{picked?(el?'Επιλεγμένη φωτογραφία · δεν αποθηκεύτηκε':'Selected photo · not saved'):saved?(el?'Αποθηκευμένη φωτογραφία':'Saved photo'):(el?'Χωρίς φωτογραφία':'No photo')}</Label>{unavailable&&<Notice>{messages.UNAVAILABLE![el?1:0]}</Notice>}
 {canEdit?<><Notice>JPEG, PNG, WebP, HEIC/HEIF · {el?'Βελτιστοποίηση έως 5 MiB':'Optimized to 5 MiB'}</Notice><Row><Action title={el?'Επιλογή φωτογραφίας':'Choose photo'} disabled={busy||disabled} onPress={()=>void choose()}/>{picked&&<><Action title={error?(el?'Επανάληψη μεταφόρτωσης':'Retry upload'):(el?'Αποθήκευση φωτογραφίας':'Upload photo')} disabled={busy||disabled} onPress={()=>void run(()=>upload())}/><Action title={el?'Απόρριψη φωτογραφίας / παράλειψη':'Discard photo / skip'} secondary disabled={busy||disabled} onPress={()=>{selection.current=null;setPicked(null);setError('');}}/></>}{saved&&<Action title={el?'Αφαίρεση φωτογραφίας':'Remove photo'} secondary disabled={busy||disabled} onPress={()=>void run(async()=>{await request({method:'DELETE',headers:{...await credentials(),'Content-Type':'application/json'},body:JSON.stringify({businessId:business.id,mediaId:saved.id,expectedActorId:actor})});const current=canonical(await refresh());if(!current||current.media.some(m=>m.id===saved.id))throw Error('SERVER');})}/>}</Row></>:<Notice>{el?'Οι αλλαγές φωτογραφιών ακολουθούν τον έλεγχο προφίλ.':'Photo changes follow existing profile moderation.'}</Notice>}{error&&<Notice>{messages[error]?.[el?1:0]??messages.SERVER![el?1:0]}</Notice>}</Panel>;
}
