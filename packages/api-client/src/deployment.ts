/** Public, reviewed identities only. Null means unapproved/unprovisioned, never autodiscover. */
export type AppEnvironment='development'|'staging'|'production';
export type DeploymentTarget={projectRef:string|null;siteOrigin:string|null;appId:string|null;easProjectId:string|null;scheme:string;backendMode?:'isolated'|'shared-development-preview'};
export type DeploymentTargets=Record<AppEnvironment,DeploymentTarget>;
export const deploymentTargets:DeploymentTargets={
 development:{projectRef:'pdraombytacqqseueuvf',siteOrigin:'http://localhost:3000',appId:null,easProjectId:null,scheme:'rantelio-dev',backendMode:'shared-development-preview'},
 // Production readiness: staging and production require independent reviewed projects.
 staging:{projectRef:null,siteOrigin:null,appId:null,easProjectId:null,scheme:'rantelio-staging',backendMode:'isolated'},
 production:{projectRef:null,siteOrigin:null,appId:null,easProjectId:null,scheme:'rantelio',backendMode:'isolated'},
};
export function appEnvironment(value:unknown):AppEnvironment{
 if(value!=='development'&&value!=='staging'&&value!=='production')throw Error('ENVIRONMENT_REQUIRED');
 return value;
}
/** Release API origins must be DNS names; private/link-local/unspecified IPs are never hosts. */
export function permanentApiHost(host:string){
 return host.length<=253&&host.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))&&!host.includes(':')&&!/^\d+(?:\.\d+){3}$/.test(host)&&host.includes('.')&&!/(?:\.lhr\.life|\.trycloudflare\.com|\.pinggy-free\.link|\.local|\.localhost|\.internal)$/.test(host);
}
export function requireTarget(value:unknown,targets:DeploymentTargets=deploymentTargets):DeploymentTarget&{projectRef:string;siteOrigin:string}{
 const env=appEnvironment(value),target=targets[env];
 if(!target.projectRef||!/^[a-z]{20}$/.test(target.projectRef)||!target.siteOrigin)throw Error('ENVIRONMENT_NOT_PROVISIONED');
 if(target.backendMode==='shared-development-preview'&&(env!=='development'||target.projectRef!=='pdraombytacqqseueuvf'))throw Error('SHARED_BACKEND_NOT_APPROVED');
 if(env==='production'&&target.projectRef==='pdraombytacqqseueuvf')throw Error('PRODUCTION_BACKEND_MUST_BE_ISOLATED');
 for(const other of ['development','staging','production'] as const){
  const sharedPair=env!=='production'&&other!=='production'&&target.backendMode==='shared-development-preview'&&targets[other].backendMode==='shared-development-preview'&&target.projectRef==='pdraombytacqqseueuvf';
  if(other!==env&&((targets[other].projectRef===target.projectRef&&!sharedPair)||targets[other].siteOrigin===target.siteOrigin||(target.appId&&targets[other].appId===target.appId)||(target.easProjectId&&targets[other].easProjectId===target.easProjectId)))throw Error('ENVIRONMENT_IDENTITY_COLLISION');
 }
 const origin=new URL(target.siteOrigin);
 if(env!=='development'&&!permanentApiHost(origin.hostname))throw Error('PERMANENT_HTTPS_ORIGIN_REQUIRED');
 if(origin.origin!==target.siteOrigin||origin.username||origin.password||(env!=='development'&&origin.protocol!=='https:'))throw Error('INVALID_ENVIRONMENT_ORIGIN');
 if(env==='development'&&target.projectRef!=='pdraombytacqqseueuvf')throw Error('DEVELOPMENT_IDENTITY_CHANGED');
 return {...target,projectRef:target.projectRef,siteOrigin:target.siteOrigin};
}
export function validatePublicTarget(env:unknown,url:unknown,targets:DeploymentTargets=deploymentTargets):boolean{
 try{return url===`https://${requireTarget(env,targets).projectRef}.supabase.co`;}catch{return false;}
}
/** Construct rather than redact. Raw errors, URLs, payloads and actor/device IDs never enter the event. */
export function safeOperationalEvent(input:Record<string,unknown>){
 if(!['web_request_failed','health_unavailable','native_request_failed'].includes(String(input.event)))throw Error('INVALID_OPERATIONAL_EVENT');
 const environment=appEnvironment(input.environment);
 if(typeof input.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(input.requestId))throw Error('INVALID_REQUEST_ID');
 const durationMs=typeof input.durationMs==='number'&&Number.isFinite(input.durationMs)&&input.durationMs>=0?Math.min(Math.round(input.durationMs),3600000):undefined;
 return {event:input.event as string,environment,requestId:input.requestId,...(durationMs===undefined?{}:{durationMs})};
}
