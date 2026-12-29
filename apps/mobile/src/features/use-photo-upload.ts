import {mediaRecoveryResultSchema,retirePhotoIntent} from '@rantelio/contracts';
import {useEffect,useRef,useState} from 'react';
import type {MutableRefObject} from 'react';
import {Platform,AppState} from 'react-native';
import {File as NativeFile,UploadType} from 'expo-file-system';
import {randomUUID} from 'expo-crypto';
import {notifySuccess,notifyFailure} from '@rantelio/api-client/feedback';
import * as ImagePicker from 'expo-image-picker';
import type {OwnerBusiness} from '@rantelio/contracts';
import {authClient} from '../lib/auth-client';
import {resolveMediaOrigin,mediaTunnelHeaders} from '../lib/media-origin';
import {businessWebUrl} from './business-onboarding-model';
import {prepareBusinessPhoto} from './prepare-business-photo';
import type {PreparedPhoto} from './prepare-business-photo';
import {PhotoTask} from './photo-task';
import {photoPendingKey,readPendingPhoto,writePendingPhoto} from './photo-pending';
import type {PendingPhoto} from './photo-pending';
import {installMediaDeviceDiagnostics,probeMediaFromDevice,mediaTrace,MEDIA_DIAGNOSTICS_VERSION,safeNativeError} from './media-device-diagnostics';

type Props={actor:string;business:OwnerBusiness;kind:'logo'|'cover'|'professional';professional?:{id:string|null};refresh:()=>Promise<unknown>;saveRef?:MutableRefObject<(id:string)=>Promise<boolean>>;onSaved?:()=>void};
type Recovery={key:string;value:PendingPhoto};
const photoFacts=(asset:PreparedPhoto|null|undefined)=>{if(!asset)return null;let exists:boolean|null=null,diskBytes:number|null=null;try{if(Platform.OS!=='web'){const file=new NativeFile(asset.uri);exists=file.exists;diskBytes=file.size;}}catch{/* Never log paths or native exceptions. */}return {mime:asset.mimeType,bytes:asset.fileSize,width:asset.width??null,height:asset.height??null,exists,diskBytes};};
const codes=new Set(['UNAVAILABLE','INVALID_IMAGE','CONVERSION','TOO_LARGE','FORBIDDEN','NETWORK','SERVER','SCHEMA_REQUIRED','SAVE_FIRST','TIMEOUT','CANCELLED','PENDING','RECOVERY','PICKER','PERMISSION','FILE_MISSING']);
export function usePhotoUpload({actor,business,kind,professional,refresh,saveRef,onSaved}:Props){
 const alive=useRef(true),working=useRef(false),selection=useRef<PreparedPhoto|null>(null),selectionRevision=useRef(0),operation=useRef<PhotoTask|null>(null),pending=useRef<Recovery|null>(null);
 const [busy,setBusy]=useState(false),[stage,setStage]=useState(''),[progress,setProgress]=useState<number|null>(null),[error,setError]=useState(''),[picked,setPicked]=useState<PreparedPhoto|null>(null),[headers,setHeaders]=useState<Record<string,string>|undefined>();
 const [pendingAssetUri,setPendingAssetUri]=useState<string|null>(null);
 const [diagnostic,setDiagnostic]=useState(''),lastDiagnostic=useRef('');
 const operationTrace=useRef('');
 const [,renderOrigin]=useState(0);
 const keyFor=(id=professional?.id)=>photoPendingKey(actor,business.id,kind,id);
 const saved=business.media.find(m=>m.kind===kind&&(!professional||m.staffId===professional.id));
 useEffect(()=>{alive.current=true;const listener=AppState.addEventListener('change',state=>{const task=operation.current;if(state==='background'&&task?.stage!=='choosing')task?.cancel();});return()=>{alive.current=false;operation.current?.cancel();listener.remove();};},[]);
 useEffect(()=>{if(Platform.OS==='web')return;let mounted=true;const task=new PhotoTask(10000);installMediaDeviceDiagnostics();void task.step('connecting',resolveMediaOrigin,8000).then(()=>{if(mounted)renderOrigin(n=>n+1);const url=businessWebUrl('/api/business-media');if(url)void probeMediaFromDevice(new URL(url).origin);}).catch(()=>{}).finally(()=>task.finish());return()=>{mounted=false;task.cancel();};},[]);
 useEffect(()=>{const task=new PhotoTask(8000),revision=selectionRevision.current;const key=photoPendingKey(actor,business.id,kind,professional?.id);void task.step('recovery',()=>readPendingPhoto(key),5000).then(value=>{console.info(JSON.stringify({event:'media_pending_restored',kind,mediaId:value?.id??null,asset:photoFacts(value?.asset)}));if(value&&alive.current&&!working.current&&selectionRevision.current===revision){pending.current={key,value};setPendingAssetUri(value.asset.uri);selection.current=value.replacement?.asset??value.asset;setPicked(selection.current);setError('PENDING');}}).catch(()=>{if(alive.current&&!working.current&&selectionRevision.current===revision)setError('RECOVERY');}).finally(()=>task.finish());return()=>task.cancel();},[actor,business.id,kind,professional?.id]);
 useEffect(()=>{const task=new PhotoTask(10000);void task.step('session',()=>authClient?.auth.getSession(),8000).then(result=>{if(alive.current&&result?.data.session?.user.id===actor)setHeaders({Authorization:`Bearer ${result.data.session.access_token}`});}).catch(()=>{}).finally(()=>task.finish());return()=>task.cancel();},[saved?.id,actor]);
 const report=(at:string,status:number,code:string)=>{console.info(JSON.stringify({event:'media_photo',kind,stage:at,status,code}));lastDiagnostic.current=`${at} / HTTP ${status} / ${code}`;if(alive.current)setDiagnostic(lastDiagnostic.current);};
 const credentials=async(task:PhotoTask)=>{
  const verified=await task.step('session',()=>authClient?.auth.getUser(),10000);
  if(verified?.error||verified?.data.user?.id!==actor)throw Error('FORBIDDEN');
  const result=await task.step('session',()=>authClient?.auth.getSession(),8000);
  if(!result?.data.session||result.data.session.user.id!==actor)throw Error('FORBIDDEN');
  console.info(JSON.stringify({event:'media_session_verified',trace:operationTrace.current,kind,actorMatched:true,sessionUserMatched:true}));
  return {Authorization:`Bearer ${result.data.session.access_token}`};
 };
 const current=async(task:PhotoTask)=>{
  const value=await task.step('checking',refresh,12000) as {business?:OwnerBusiness}|OwnerBusiness|undefined;
  const profile=value&&('business' in value?value.business:value as OwnerBusiness);
  if(!profile||profile.id!==business.id)throw Error('FORBIDDEN');console.info(JSON.stringify({event:'media_readback',trace:operationTrace.current,kind,mediaId:pending.current?.value.id??null,attached:profile.media.some(m=>m.id===pending.current?.value.id&&m.kind===kind),postApprovalCapability:typeof profile.postApprovalEditsEnabled==='boolean'}));return profile;
 };
 const clearPending=async(task:PhotoTask,key:string,preserveSelection=false)=>{
  await task.step('finishing',()=>writePendingPhoto(key,null),5000);task.ensure();pending.current=null;setPendingAssetUri(null);if(!preserveSelection){selection.current=null;setPicked(null);}
 };
 const lookupPending=async(task:PhotoTask,id=professional?.id)=>{
  const key=keyFor(id);let item=pending.current?.key===key?pending.current:null;
  if(!item){const value=await task.step('recovery',()=>readPendingPhoto(key),5000);if(value){item=pending.current={key,value};setPendingAssetUri(value.asset.uri);}}

  console.info(JSON.stringify({event:'media_pending',trace:operationTrace.current,kind,mediaId:item?.value.id??null,replacement:Boolean(item&&selection.current&&selection.current.uri!==item.value.asset.uri),pending:photoFacts(item?.value.asset),selected:photoFacts(selection.current)}));
  return item;
 };
 const reconcile=async(task:PhotoTask,item:Recovery,id=professional?.id,preserveSelection=false)=>{
  const profile=await current(task);
  if(!profile.media.some(m=>m.id===item.value.id&&m.kind===kind&&(!professional||m.staffId===id)))return false;
  if(item.value.replacement){
   const next={key:item.key,value:item.value.replacement};await task.step('finishing',()=>writePendingPhoto(next.key,next.value),5000);task.ensure();pending.current=next;setPendingAssetUri(next.value.asset.uri);
   if(!preserveSelection||selection.current?.uri===item.value.asset.uri){selection.current=next.value.asset;setPicked(next.value.asset);}
   console.info(JSON.stringify({event:'media_pending_promoted',trace:operationTrace.current,kind,confirmedMediaId:item.value.id,nextMediaId:next.value.id}));
  }else await clearPending(task,item.key,preserveSelection);
  return true;
 };
 const request=async(task:PhotoTask,init:RequestInit,nativePhoto?:{asset:PreparedPhoto;parameters:Record<string,string>})=>{
  await task.step('connecting',resolveMediaOrigin,8000);const url=businessWebUrl('/api/business-media');if(!url)throw Error('UNAVAILABLE');
  const trace=operationTrace.current||mediaTrace(),started=Date.now(),tracedHeaders=new Headers(init.headers);tracedHeaders.set('X-Media-Trace',trace);for(const [key,value]of Object.entries(mediaTunnelHeaders(url)??{}))tracedHeaders.set(key,value);
  console.info(JSON.stringify({event:'media_device',version:MEDIA_DIAGNOSTICS_VERSION,phase:'upload_start',trace,origin:new URL(url).origin,method:init.method,kind,mediaId:nativePhoto?.parameters.mediaId??null}));
  return task.step('uploading',async()=>{
   let response:Response;
   try{
    if(nativePhoto&&Platform.OS!=='web'){
     const {asset,parameters}=nativePhoto;let bucket=-1;
     console.info(JSON.stringify({event:'media_device',phase:'native_file_upload',trace,fileBytes:asset.fileSize,mime:asset.mimeType}));
     const result=await new NativeFile(asset.uri).upload(url,{httpMethod:'POST',uploadType:UploadType.MULTIPART,fieldName:'file',mimeType:asset.mimeType,parameters,headers:Object.fromEntries(tracedHeaders.entries()),sessionType:'foreground',signal:task.signal,onProgress:({bytesSent,totalBytes})=>{
      if(task.signal.aborted)return;const percent=totalBytes>0?Math.max(0,Math.min(100,Math.floor(bytesSent/totalBytes*100))):0;
      if(alive.current)setProgress(percent);if(Math.floor(percent/10)!==bucket){bucket=Math.floor(percent/10);console.info(JSON.stringify({event:'media_device',phase:'upload_progress',trace,bytesSent,totalBytes,percent}));}
     }});
     response=new Response(result.body,{status:result.status,headers:result.headers});
    }else response=await fetch(url,{...init,credentials:'omit',headers:tracedHeaders,signal:task.signal});
   }
   catch(error){task.ensure();const encoding=error instanceof Error&&error.message.includes('Unsupported FormData');report(encoding?'multipart':'transport',0,encoding?'ENCODING_UNSUPPORTED':'NETWORK');console.info(JSON.stringify({event:'media_device',phase:'fetch_error',trace,elapsedMs:Date.now()-started,error:safeNativeError(error instanceof Error?error.message:String(error))}));throw Error(encoding?'CONVERSION':'NETWORK');}
   task.ensure();const responseStage=response.headers?.get('X-Media-Stage');
   console.info(JSON.stringify({event:'media_device',phase:'upload_response',trace,status:response.status,stage:responseStage&&/^[a-z_]{1,32}$/.test(responseStage)?responseStage:'api',elapsedMs:Date.now()-started}));
   // A permanent rejection ends immediately, even if its response body stalls.
   if(response.status===401||response.status===403){report(responseStage&&/^[a-z_]{1,32}$/.test(responseStage)?responseStage:'api',response.status,'FORBIDDEN');throw Error('FORBIDDEN');}
   const body=await response.json();task.ensure();
   if(!response.ok){if(response.status===409&&body.error==='OPERATION_RETIRED')throw Error('RETIRED');const at=response.headers?.get('X-Media-Stage');report(at&&/^[a-z_]{1,32}$/.test(at)?at:'api',response.status,'REJECTED');throw Error(response.status===401||response.status===403?'FORBIDDEN':response.status===409?'PENDING':response.status===413?'TOO_LARGE':body.error==='INVALID_IMAGE'?'INVALID_IMAGE':body.error==='SCHEMA_REQUIRED'?'SCHEMA_REQUIRED':'SERVER');}
   return body as {id?:string};
  },30000);
 };
 const recover=async(task:PhotoTask,item:Recovery,id:string|null|undefined,retireActive:boolean)=>{
  let value:unknown;
  try{value=await request(task,{method:'POST',headers:{...await credentials(task),'Content-Type':'application/json'},body:JSON.stringify({operation:'recover',businessId:business.id,mediaId:item.value.id,expectedActorId:actor,kind,...(professional?{staffId:id}:{}),mimeType:item.value.asset.mimeType,retireActive})});}
  catch(error){
   // An unapplied capability may only resume the SAME legacy identity in development.
   // It must never permit retirement/new identity from an empty read.
   if(error instanceof Error&&error.message==='SCHEMA_REQUIRED'&&(process.env.EXPO_PUBLIC_APP_ENV??'development')==='development'&&process.env.EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED!=='true')return false;
   throw error;
  }
  const proof=mediaRecoveryResultSchema.parse(value);if(proof.id!==item.value.id)throw Error('RECOVERY');
  if(proof.state==='active')return false;
  if(proof.state==='committed'){if(!await reconcile(task,item,id,Boolean(item.value.replacement)))throw Error('PENDING');return true;}
  const profile=await current(task),attached=profile.media.some(media=>media.id===item.value.id);
  const next=retirePhotoIntent(item.value,proof,attached,item.value.replacement?.id??randomUUID());
  await task.step('recovery',()=>writePendingPhoto(item.key,next),5000);task.ensure();pending.current={key:item.key,value:next};setPendingAssetUri(next.asset.uri);selection.current=next.asset;setPicked(next.asset);
  console.info(JSON.stringify({event:'media_pending_retired',trace:operationTrace.current,kind,retiredMediaId:proof.id,nextMediaId:next.id}));return true;
 };
 const upload=async(task:PhotoTask,id=professional?.id,recoverPrevious=false)=>{
  if(professional&&!id)throw Error('SAVE_FIRST');let item=await lookupPending(task,id);const selected=selection.current,auth=await credentials(task);let checkFirst=Boolean(item);
  if(item&&selected&&selected.uri!==item.value.asset.uri&&selected.uri!==item.value.replacement?.asset.uri){
   const replacementId=randomUUID();if(replacementId===item.value.id)throw Error('RECOVERY');
   item={key:item.key,value:{...item.value,replacement:{id:replacementId,asset:selected}}};
   await task.step('recovery',()=>writePendingPhoto(item!.key,item!.value),5000);task.ensure();pending.current=item;setPendingAssetUri(item.value.asset.uri);
  }
  if(!item){if(!selected)return;item={key:keyFor(id),value:{id:randomUUID(),asset:selected}};await task.step('recovery',()=>writePendingPhoto(item!.key,item!.value),5000);task.ensure();pending.current=item;setPendingAssetUri(item.value.asset.uri);}
  // At most an immutable uncertain operation followed by its durable selected replacement.
  for(let leg=0;item&&leg<2;leg++){
   const active:Recovery=item,hasReplacement=Boolean(active.value.replacement);
   let confirmed=checkFirst&&await reconcile(task,active,id,hasReplacement);
   if(!confirmed&&checkFirst&&process.env.EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED==='true'){
    const missing=Platform.OS!=='web'&&new NativeFile(active.value.asset.uri).exists===false;
    if(missing&&(!hasReplacement||recoverPrevious))throw Error('FILE_MISSING');
    const changed=await recover(task,active,id,missing||hasReplacement&&!recoverPrevious);
    if(changed){item=pending.current;checkFirst=false;if(item)continue;confirmed=true;}
   }
   if(!confirmed){
    const asset=active.value.asset;
    if(Platform.OS!=='web'&&new NativeFile(asset.uri).exists===false)throw Error('FILE_MISSING');
    const parameters:Record<string,string>={businessId:business.id,kind,expectedActorId:actor,mediaId:active.value.id};if(professional)parameters.staffId=id!;
    let form:FormData|undefined;
    if(Platform.OS==='web'){form=new FormData();for(const [key,value]of Object.entries(parameters))form.append(key,value);const file=await task.step('preparing',async()=>await(await fetch(asset.uri,{signal:task.signal})).blob(),10000);form.append('file',file,asset.fileName);}
    try{const receipt=await request(task,{method:'POST',headers:auth,body:form},{asset,parameters});if(receipt.id!==active.value.id)throw Error('PENDING');
     confirmed=await reconcile(task,active,id,hasReplacement);if(!confirmed)throw Error('SERVER');
    }catch(error){if(!(error instanceof Error)||error.message!=='RETIRED')throw error;if(!await recover(task,active,id,true))throw Error('PENDING');item=pending.current;checkFirst=false;if(item)continue;confirmed=true;}
   }
   task.ensure();item=pending.current;checkFirst=false;
   if(recoverPrevious&&item){notifySuccess('photoRecovered',{actor,key:`${kind}:${active.value.id}`});return;}
   if(!item){
    notifySuccess('photoSaved',{actor,key:`${kind}:${active.value.id}`});onSaved?.();
    if(__DEV__){console.info(JSON.stringify({event:'media_device',phase:'persisted',trace:operationTrace.current,kind,mediaId:active.value.id,confirmed:true}));const url=businessWebUrl('/api/business-media');if(url)void probeMediaFromDevice(new URL(url).origin,'persisted');}
    return;
   }
  }
  throw Error('RECOVERY');
 };
 const run=async(work:(task:PhotoTask)=>Promise<void>)=>{
  if(working.current)return false;working.current=true;selectionRevision.current++;operationTrace.current=mediaTrace();setBusy(true);setProgress(null);setError('');setDiagnostic('');lastDiagnostic.current='';
  const task=new PhotoTask(90000,at=>{console.info(JSON.stringify({event:'media_operation',trace:operationTrace.current,kind,stage:at}));if(alive.current)setStage(at);});operation.current=task;
  try{await task.step('starting',()=>work(task),90000);task.ensure();return true;}
  catch(error){const code=error instanceof Error&&codes.has(error.message)?error.message:'SERVER';if(alive.current){if(!lastDiagnostic.current)report(task.stage,0,code);setError(code);if(!['CANCELLED','PENDING'].includes(code))notifyFailure({actor,onRetry:()=>void run(work)});}return false;}
  finally{task.finish();if(operation.current===task){operation.current=null;working.current=false;if(alive.current){setBusy(false);setStage('');}}}
 };
 const save=()=>run(task=>upload(task));
 useEffect(()=>{if(saveRef)saveRef.current=id=>selection.current?run(task=>upload(task,id)):Promise.resolve(true);});
 const choose=()=>run(async task=>{
  // Opening the system picker never waits on upload recovery or another photo field.
  selectionRevision.current++;
  console.info(JSON.stringify({event:'media_picker',kind,phase:'open'}));
  let result:ImagePicker.ImagePickerResult;
  try{result=await task.step('choosing',()=>ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:false,allowsEditing:kind==='cover',aspect:kind==='cover'?[16,9]:[1,1],quality:1,preferredAssetRepresentationMode:ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible}),60000);}
  catch(error){task.ensure();const message=error instanceof Error?error.message:'',code=error&&typeof error==='object'&&'code' in error?String(error.code):'';throw Error(/permission|denied|not authorized/i.test(code+' '+message)?'PERMISSION':'PICKER');}
  if(result.canceled||!result.assets[0])return;
  const photo=await task.step('preparing',()=>prepareBusinessPhoto(result.assets[0]!,kind==='cover',task.signal),30000);task.ensure();selection.current=photo;setPicked(photo);console.info(JSON.stringify({event:'media_prepared',trace:operationTrace.current,kind,sourceWidth:result.assets[0]!.width,sourceHeight:result.assets[0]!.height,width:photo.width??null,height:photo.height??null,mime:photo.mimeType,bytes:photo.fileSize}));
 });
 const discard=()=>run(async task=>{
  const item=await lookupPending(task);if(item?.value.replacement){const value={id:item.value.id,asset:item.value.asset};await task.step('recovery',()=>writePendingPhoto(item.key,value),5000);task.ensure();pending.current={key:item.key,value};setPendingAssetUri(value.asset.uri);}
  selection.current=null;setPicked(null);setError(pending.current?'PENDING':'');
 });
 const check=()=>run(async task=>{await credentials(task);const item=await lookupPending(task),replacement=Boolean(item&&selection.current&&selection.current.uri!==item.value.asset.uri);if(item&&!await reconcile(task,item,professional?.id,replacement))throw Error('PENDING');if(item)notifySuccess(replacement?'photoRecovered':'photoSaved',{actor,key:`${kind}:${item.value.id}`});});
 const remove=()=>run(async task=>{
  if(!saved)return;const auth=await credentials(task);const profile=await current(task);
  if(profile.media.some(m=>m.id===saved.id))await request(task,{method:'DELETE',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({businessId:business.id,mediaId:saved.id,expectedActorId:actor})});
  if((await current(task)).media.some(m=>m.id===saved.id))throw Error('SERVER');
  notifySuccess('photoRemoved',{actor,key:saved.id});
 });
 return {busy,stage,progress,error,picked,headers,diagnostic,choose,save,discard,remove,check,hasPrevious:Boolean(pendingAssetUri&&picked&&picked.uri!==pendingAssetUri),retryPrevious:()=>run(task=>upload(task,professional?.id,true)),cancel:()=>operation.current?.cancel()};
}
