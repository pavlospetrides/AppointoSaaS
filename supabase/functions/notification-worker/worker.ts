/** Server-only providers. No user-authored recipients, subjects, body or URLs. */
export type Outcome='sent'|'ticket'|'retry'|'permanent'|'uncertain'|'invalid';
export type Delivery={id:string;notificationId?:string;channel:'email'|'push';recipient:string;locale:'en'|'el';kind:string};
export type ProviderResult={state:Outcome;ticket?:string};
export interface Provider{send(delivery:Delivery):Promise<ProviderResult>}
type Http=typeof fetch;
export function emailTemplate(kind:string,locale:'en'|'el'){
 const en:Record<string,string>={created:'Appointment confirmed',cancelled:'Appointment cancelled',rescheduled:'Appointment rescheduled',reminder:'Appointment reminder',completed:'Appointment completed',no_show:'Appointment status updated'};
 const el:Record<string,string>={created:'Επιβεβαίωση ραντεβού',cancelled:'Ακύρωση ραντεβού',rescheduled:'Αλλαγή ραντεβού',reminder:'Υπενθύμιση ραντεβού',completed:'Ολοκλήρωση ραντεβού',no_show:'Ενημέρωση ραντεβού'};
 return {subject:(locale==='el'?el:en)[kind]??(locale==='el'?el.no_show!:en.no_show!),text:locale==='el'?'Ανοίξτε το Rantelio και συνδεθείτε για να δείτε την ενημέρωση του ραντεβού σας.':'Open Rantelio and sign in to view your appointment update.'};
}
const validEmail=(s:string)=>s.length<=254&&/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(s);
const classify=(status:number):Outcome=>status===429?'retry':status>=400&&status<500?'permanent':'uncertain';
export class ResendProvider implements Provider{
 private key:string;private from:string;private http:Http;
 constructor(key:string,from:string,http:Http=fetch){this.key=key;this.from=from;this.http=http;}
 async send(d:Delivery):Promise<ProviderResult>{
  if(d.channel!=='email'||!validEmail(d.recipient)||/[\r\n]/.test(this.from))return {state:'permanent'};
  try{const t=emailTemplate(d.kind,d.locale);const r=await this.http('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${this.key}`,'Content-Type':'application/json','Idempotency-Key':d.id},body:JSON.stringify({from:this.from,to:[d.recipient],subject:t.subject,text:t.text}),signal:AbortSignal.timeout(8000)});
   if(!r.ok)return {state:classify(r.status)};const body=await r.json();return {state:typeof body.id==='string'?'sent':'uncertain'};
  }catch{return {state:'uncertain'};}
 }
}
export class ExpoProvider implements Provider{
 private key:string;private http:Http;
 constructor(key:string,http:Http=fetch){this.key=key;this.http=http;}
 async send(d:Delivery):Promise<ProviderResult>{
  if(d.channel!=='push'||!/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{1,200}\]$/.test(d.recipient))return {state:'permanent'};
  try{const r=await this.http('https://exp.host/--/api/v2/push/send',{method:'POST',headers:{Authorization:`Bearer ${this.key}`,'Content-Type':'application/json'},body:JSON.stringify([{to:d.recipient,title:'Rantelio',body:d.locale==='el'?'Ανοίξτε το Rantelio για την ενημέρωση του ραντεβού σας.':'Open Rantelio to view your appointment update.',data:{notificationId:d.notificationId},channelId:'appointments',sound:'default'}]),signal:AbortSignal.timeout(8000)});
   if(!r.ok)return {state:classify(r.status)};const data=(await r.json()).data;
   if(!Array.isArray(data)||data.length!==1)return {state:'uncertain'};
   const t=data[0];if(t.status==='ok'&&typeof t.id==='string')return {state:'ticket',ticket:t.id};
   return {state:t.details?.error==='DeviceNotRegistered'?'invalid':t.details?.error==='MessageRateExceeded'?'retry':'permanent'};
  }catch{return {state:'uncertain'};}
 }
 async receipts(ids:string[]):Promise<Record<string,Outcome>>{
  if(ids.length===0||ids.length>20)return {};
  try{const r=await this.http('https://exp.host/--/api/v2/push/getReceipts',{method:'POST',headers:{Authorization:`Bearer ${this.key}`,'Content-Type':'application/json'},body:JSON.stringify({ids}),signal:AbortSignal.timeout(8000)});if(!r.ok)return {};
   const data=(await r.json()).data;if(!data||typeof data!=='object')return {};const result:Record<string,Outcome>={};
   for(const id of ids){const t=data[id];if(!t)continue;result[id]=t.status==='ok'?'sent':t.details?.error==='DeviceNotRegistered'?'invalid':t.status==='error'?'permanent':'retry';}return result;
  }catch{return {};}
 }
}
/** Used only by explicit automated acceptance injection, never selected by a client. */
export class MockProvider implements Provider{
 private state:Outcome;
 constructor(state:Outcome='sent'){this.state=state;}
 async send():Promise<ProviderResult>{return {state:this.state,...(this.state==='ticket'?{ticket:'synthetic-ticket'}:{})};}
 async receipts(ids:string[]):Promise<Record<string,Outcome>>{return Object.fromEntries(ids.map(id=>[id,this.state==='invalid'?'invalid':'sent']));}
}
type Job={id:string;claimId:string;ticket?:string};
export type WorkerRpc=(q:Record<string,unknown>)=>Promise<unknown>;
export async function runWorker(rpc:WorkerRpc,providers:{email?:Provider;push?:Provider&{receipts(ids:string[]):Promise<Record<string,Outcome>>}},deadline=Date.now()+40000){
 let delivered=0;let external=0;
 const jobs=await rpc({operation:'claim'}) as Job[];
 for(const job of jobs??[]){if(Date.now()>deadline)break;try{if(await rpc({operation:'deliver',...job}))delivered++;}catch{await rpc({operation:'fail',...job});}}
 // Disabled providers must leave queued delivery pending; SQL flags are an additional gate.
 if((providers.email||providers.push)&&Date.now()+8000<deadline){const pending=await rpc({operation:'claimExternal',channels:Object.keys(providers).filter(channel=>providers[channel as 'email'|'push'])}) as Job[];
  for(const job of pending??[]){if(Date.now()>deadline)break;
   const d=await rpc({operation:'prepare',...job}) as Delivery|null;if(!d)continue;
   const provider=providers[d.channel];const result=provider?await provider.send(d):{state:'uncertain' as const};
   await rpc({operation:'settle',...job,outcome:result.state,...(result.ticket?{ticket:result.ticket}:{})});external++;
  }
 }
 if(providers.push&&Date.now()<deadline){const receipts=await rpc({operation:'receipts'}) as Job[];const ids=(receipts??[]).map(j=>j.ticket!);const outcomes=await providers.push.receipts(ids);
  for(const job of receipts??[])await rpc({operation:'receipt',id:job.id,claimId:job.claimId,outcome:outcomes[job.ticket!]??'retry'});
 }
 return {delivered,external};
}
