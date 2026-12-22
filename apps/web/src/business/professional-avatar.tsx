'use client';
import {useState} from 'react';
import Image from 'next/image';
import type {OwnerBusiness,PublicBusiness} from '@rantelio/contracts';
export function ProfessionalAvatar({business,staffId,name}:{business:Pick<OwnerBusiness|PublicBusiness,'media'>;staffId:string;name:string}){
 const [failed,setFailed]=useState<string|null>(null),media=business.media.find(m=>m.kind==='professional'&&m.staffId===staffId);
 return <span style={{display:'inline-flex',width:48,height:48,borderRadius:'50%',overflow:'hidden',alignItems:'center',justifyContent:'center',flexShrink:0}}>{media&&media.id!==failed?<Image unoptimized src={`/api/business-media/${media.id}`} alt={name} width={48} height={48} style={{objectFit:'cover'}} onError={()=>setFailed(media.id)}/>:<span aria-label={name}>{name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('')}</span>}</span>;
}
