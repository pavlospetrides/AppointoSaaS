/** Request routing headers are diagnostic inputs, never a source of CSRF trust. */
export function mutationOriginPolicy(request:Request,siteOrigin:string,expoOrigin:string|undefined,development:boolean){
 const origin=request.headers.get('origin'),authorization=request.headers.get('authorization');
 const bearer=/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(authorization??'');
 if(origin===siteOrigin)return {allowed:true,reason:'SITE_ORIGIN'} as const;
 if(!bearer)return {allowed:false,reason:authorization?'INVALID_BEARER':'ORIGIN_OR_BEARER_REQUIRED'} as const;
 if(!origin)return {allowed:true,reason:'NATIVE_BEARER'} as const;
 if(origin===expoOrigin||development&&['http://localhost:8083','http://127.0.0.1:8083'].includes(origin))return {allowed:true,reason:'EXPO_BEARER'} as const;
 return {allowed:false,reason:'UNTRUSTED_ORIGIN'} as const;
}
function safeOrigin(value:string|null){if(value===null)return 'absent';if(value==='null')return 'opaque';try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password&&url.pathname==='/'&&!url.search&&!url.hash?url.origin:'invalid';}catch{return 'invalid';}}
function safeHost(value:string|null){return value&&value.length<=253&&/^[a-z0-9.[\]:-]+$/i.test(value)?value:'absent-or-invalid';}
export function mediaRequestHeaders(request:Request){
 const headers=request.headers,authorization=headers.get('authorization'),proto=headers.get('x-forwarded-proto'),site=headers.get('sec-fetch-site');
 return {origin:safeOrigin(headers.get('origin')),host:safeHost(headers.get('host')),forwardedHost:safeHost(headers.get('x-forwarded-host')),forwardedProto:proto==='https'||proto==='http'?proto:'absent-or-invalid',authorization:authorization===null?'absent':/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(authorization)?'bearer':'invalid',fetchSite:site&&['same-origin','same-site','cross-site','none'].includes(site)?site:'absent-or-invalid'};
}
