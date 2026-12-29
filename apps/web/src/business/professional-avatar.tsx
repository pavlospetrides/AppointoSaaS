'use client';
import {useEffect,useState} from 'react';
import Image from 'next/image';
import type {OwnerBusiness,PublicBusiness} from '@rantelio/contracts';
import {subscribeNotifications} from '@rantelio/api-client/feedback';
type Props={business?:Pick<OwnerBusiness|PublicBusiness,'media'>&{id?:string;slug?:string};businessId?:string;businessSlug?:string;staffId:string;name:string;size?:number;authenticated?:boolean};
export function ProfessionalAvatar({business,businessId,businessSlug,staffId,name,size=48,authenticated=false}:Props){
 const [revision,setRevision]=useState(0),[failed,setFailed]=useState<string|null>(null);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible')setRevision(v=>v+1);};window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);const unsubscribe=subscribeNotifications(event=>{if(event.kind==='success'&&['photoSaved','photoRemoved','photoRecovered'].includes(event.code))refresh();});return()=>{window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);unsubscribe();};},[]);
 const id=businessId??business?.id,candidate=business?.media.find(m=>m.kind==='professional'&&m.staffId===staffId),media=authenticated?candidate:undefined;
 const slug=businessSlug??business?.slug;
 const path=media?`/api/business-media/${media.id}`:id?`/api/business-media/professional/${id}/${staffId}${slug?`?slug=${encodeURIComponent(slug)}`:''}`:null;
 const key=`${path}:${candidate?.id??''}:${revision}`;
 return <span style={{display:'inline-flex',width:size,height:size,borderRadius:'50%',overflow:'hidden',alignItems:'center',justifyContent:'center',flexShrink:0}}>{path&&key!==failed?<Image key={key} unoptimized src={`${path}${path.includes('?')?'&':'?'}v=${revision}`} alt={name} width={size} height={size} style={{objectFit:'cover'}} onError={()=>setFailed(key)}/>:<span aria-label={name}>{name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('')}</span>}</span>;
}
