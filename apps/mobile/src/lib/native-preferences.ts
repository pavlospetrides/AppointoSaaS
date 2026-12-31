import {notifySuccess} from '@rantelio/api-client/feedback';
import {accountProfileSchema} from '@rantelio/contracts';
import type {AccountProfile} from '@rantelio/contracts';
import type {IntentStorage} from '@rantelio/api-client';
import {nativeDiagnostic} from './native-diagnostics';
export type Appearance=AccountProfile['preferences']['appearance'];
export type PreferencePatch=Partial<AccountProfile['preferences']>&{locale?:'en'|'el';displayName?:string};
type Snapshot={actor:string|null;appearance:Appearance;locale:'en'|'el';profile:AccountProfile|null;status:'loading'|'saving'|'saved'|'offline'};
type Transport={load:(actor:string,signal:AbortSignal)=>Promise<AccountProfile>;save:(actor:string,profile:AccountProfile,signal:AbortSignal)=>Promise<unknown>};
const apply=(profile:AccountProfile,patch:PreferencePatch):AccountProfile=>accountProfileSchema.parse({...profile,...(patch.displayName!==undefined?{displayName:patch.displayName}:{}),...(patch.locale?{locale:patch.locale}:{}),preferences:{...profile.preferences,...Object.fromEntries(Object.entries(patch).filter(([key])=>key!=='locale'&&key!=='displayName'))}});
/** One actor-scoped authority for local choice, pending writes and server reconciliation. */
export class NativePreferences{
 private value:Snapshot={actor:null,appearance:'system',locale:'en',profile:null,status:'loading'};
 private listeners=new Set<()=>void>();private generation=0;private revision=0;private actor:string|null|undefined;private dirty:PreferencePatch={};private canonical:AccountProfile|null=null;private controller=new AbortController();private work:{generation:number;task:Promise<void>}|null=null;private disk=Promise.resolve();private hydrated=false;
 constructor(private storage:IntentStorage,private transport:Transport){}
 subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
 getSnapshot=()=>this.value;
 boot(){if(this.actor===undefined)this.bind(null);}
 private emit(update:Partial<Snapshot>){this.value={...this.value,...update};for(const listener of this.listeners)listener();}
 private current(generation:number){return generation===this.generation&&!this.controller.signal.aborted;}
 private async request<T>(run:(signal:AbortSignal)=>Promise<T>){
  const controller=new AbortController(),parent=this.controller.signal;let timer:ReturnType<typeof setTimeout>|undefined,rejectAbort:(reason:Error)=>void=()=>{};
  const abort=()=>{controller.abort();rejectAbort(Error('STALE_PREFERENCE'));};parent.addEventListener('abort',abort,{once:true});
  try{return await Promise.race([run(controller.signal),new Promise<never>((_,reject)=>{rejectAbort=reject;if(parent.aborted){abort();return;}timer=setTimeout(()=>{controller.abort();reject(Error('PREFERENCE_TIMEOUT'));},15000);})]);}finally{clearTimeout(timer);parent.removeEventListener('abort',abort);}
 }
 private persist(){
  const generation=this.generation,key=`rantelio.preferences.v1.${this.actor??'guest'}`,record=JSON.stringify({version:1,appearance:this.value.appearance,locale:this.value.locale,dirty:this.dirty});
  const run=async()=>{if(this.current(generation)){await this.storage.setItem(key,record);if(this.current(generation)&&await this.storage.getItem(key)!==record)throw Error('LOCAL_PREFERENCE_RECONCILIATION');}};const task=this.disk.then(run,run);this.disk=task.catch(()=>{});return task;
 }
 bind(actor:string|null){
  if(this.actor===actor&&this.hydrated)return;this.controller.abort();this.controller=new AbortController();this.actor=actor;const generation=++this.generation,start=this.revision;this.canonical=null;this.dirty={};this.hydrated=false;
  this.emit({actor,appearance:'system',locale:'en',profile:null,status:'loading'});
  void (async()=>{
   try{const raw=await this.storage.getItem(`rantelio.preferences.v1.${actor??'guest'}`);if(!this.current(generation))return;
    if(raw){const record=JSON.parse(raw) as {version?:number;appearance?:unknown;locale?:unknown;dirty?:PreferencePatch};if(record.version===1&&['system','light','dark'].includes(String(record.appearance))&&(record.locale==='en'||record.locale==='el')){
     const pending=record.dirty??{};const safe:PreferencePatch={};if(['system','light','dark'].includes(String(pending.appearance)))safe.appearance=pending.appearance;if(pending.locale==='en'||pending.locale==='el')safe.locale=pending.locale;if(typeof pending.emailNotifications==='boolean')safe.emailNotifications=pending.emailNotifications;if(typeof pending.pushNotifications==='boolean')safe.pushNotifications=pending.pushNotifications;
     if(typeof pending.city==='string'&&pending.city.length<=100)safe.city=pending.city;if(typeof pending.displayName==='string'&&pending.displayName.trim()&&pending.displayName.length<=120)safe.displayName=pending.displayName;
     this.dirty={...safe,...this.dirty};if(this.revision===start)this.emit({appearance:record.appearance as Appearance,locale:record.locale});
    }}
   }catch{/* Corrupt/unsupported local storage never changes authorization. */}
   if(!this.current(generation))return;this.hydrated=true;
   if(actor)await this.sync(false,false);else {this.dirty={};try{await this.persist();if(this.current(generation))this.emit({status:'saved'});}catch{if(this.current(generation))this.emit({status:'offline'});}}
  })();
 }
 change(patch:PreferencePatch){
  ++this.revision;this.dirty={...this.dirty,...patch};this.emit({...(patch.appearance?{appearance:patch.appearance}:{}),...(patch.locale?{locale:patch.locale}:{}),...(this.canonical?{profile:apply(this.canonical,this.dirty)}:{}),status:'saving'});
  const generation=this.generation,revision=this.revision;if(!this.actor)this.dirty={};void this.persist().then(()=>{if(!this.actor&&this.current(generation)&&revision===this.revision){this.emit({status:'saved'});notifySuccess('preferencesSaved',{actor:'anonymous'});}},()=>{if(this.current(generation))this.emit({status:'offline'});});if(this.actor&&this.hydrated)void this.sync();
 }
 retry=()=>this.sync(true);
 refresh=()=>this.sync(true,false);
 private sync(force=false,announce=true):Promise<void>{
  const generation=this.generation,actor=this.actor;if(!actor)return this.persist().then(()=>{if(this.current(generation)){this.emit({status:'saved'});if(announce)notifySuccess('preferencesSaved',{actor:'anonymous'});}},()=>{if(this.current(generation))this.emit({status:'offline'});});if(this.work?.generation===generation)return this.work.task;
  const task=(async()=>{
   let savedChange=false;try{
    if(force||!this.canonical){const profile=accountProfileSchema.parse(await this.request(signal=>this.transport.load(actor,signal)));if(!this.current(generation))return;this.canonical=profile;}
    const render=()=>{const profile=apply(this.canonical!,this.dirty);this.emit({profile,appearance:profile.preferences.appearance,locale:profile.locale});};render();
    while(Object.keys(this.dirty).length){
     const patch={...this.dirty},expected=apply(this.canonical!,patch);this.emit({status:'saving'});
     await this.request(signal=>this.transport.save(actor,expected,signal));if(!this.current(generation))return;
     const saved=accountProfileSchema.parse(await this.request(signal=>this.transport.load(actor,signal)));if(!this.current(generation))return;
     if(JSON.stringify(saved)!==JSON.stringify(expected))throw Error('PREFERENCE_RECONCILIATION');
     this.canonical=saved;for(const key of Object.keys(patch) as (keyof PreferencePatch)[])if(this.dirty[key]===patch[key])delete this.dirty[key];render();await this.persist();savedChange=true;
    }
    if(this.current(generation)){await this.persist();this.emit({status:'saved'});if(announce&&(savedChange||force))notifySuccess('preferencesSaved',{actor});nativeDiagnostic('preferences-confirmed');}
   }catch{if(this.current(generation)){this.emit({status:'offline'});nativeDiagnostic('preferences-pending',{reason:'retry-required'});}}
   finally{if(this.work?.generation===generation)this.work=null;}
  })();this.work={generation,task};return task;
 }
 dispose(){++this.generation;this.controller.abort();this.actor=undefined;this.hydrated=false;}
}
