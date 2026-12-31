import {useEffect,useState} from 'react';
import {getPublicBusiness,getMarketplaceProfile,searchAvailableAppointments,cyprusDate,shiftLocalDate} from '@rantelio/api-client';
import {businessSlugSchema} from '@rantelio/contracts';
import {providers} from '@rantelio/preview';
import {authClient} from '../lib/auth-client';
import {photos} from '../components/ui';
import {homeMediaUrl} from '../components/home-card';
import type {PublicBusiness,AvailabilityOffer} from '@rantelio/contracts';
import type {Locale} from '@rantelio/i18n';

export function useProfileBusiness(slug:string,synthetic:boolean){
  const [attempt,setAttempt]=useState(0);
  const [state,setState]=useState<{slug:string;key:string;business:PublicBusiness|null;error:boolean}|null>(null);
  const key=`${slug}:${attempt}`;
  useEffect(()=>{
    if(synthetic)return;
    const abort=new AbortController();
    void (async()=>{
      try{
        const business=businessSlugSchema.safeParse(slug).success&&authClient?await getPublicBusiness(authClient,slug,abort.signal):null;
        if(!abort.signal.aborted)setState({slug,key,business,error:false});
      }catch{if(!abort.signal.aborted)setState(previous=>({slug,key,business:previous?.slug===slug?previous.business:null,error:true}));}
    })();
    return()=>abort.abort();
  },[slug,synthetic,attempt,key]);
  return {business:state?.slug===slug?state.business:undefined,error:state?.key===key&&state.error,loading:state?.key!==key,retry:()=>setAttempt(n=>n+1)};
}
export type ProfileDetails=Awaited<ReturnType<typeof getMarketplaceProfile>>;
export function useProfileDetails(business:PublicBusiness|null){
  const key=business?.id??'';const [attempt,setAttempt]=useState(0);
  const [state,setState]=useState<{key:string;details:ProfileDetails;offer:AvailabilityOffer|null;error:boolean}|null>(null);
  const slug=business?.slug;
  useEffect(()=>{
    if(!key||!slug||!authClient)return;
    const abort=new AbortController();const date=cyprusDate();
    void Promise.allSettled([getMarketplaceProfile(authClient,slug,abort.signal),searchAvailableAppointments(authClient,{businessId:key,dateFrom:date,dateTo:shiftLocalDate(date,6),limit:1},abort.signal)]).then(([details,offers])=>{
      if(!abort.signal.aborted)setState({key,details:details.status==='fulfilled'?details.value:null,offer:offers.status==='fulfilled'?offers.value.offers[0]??null:null,error:details.status==='rejected'});
    });return()=>abort.abort();
  },[key,slug,attempt]);
  return {details:state?.key===key?state.details:null,offer:state?.key===key?state.offer:null,error:state?.key===key&&state.error,loading:!!key&&state?.key!==key,retry:()=>setAttempt(n=>n+1)};
}
export type ProfileModel=PublicBusiness&{synthetic:boolean;images:(string|number)[];staffRoles?:Record<string,string>};
export function profileModel(business:PublicBusiness):ProfileModel{
  return {...business,synthetic:false,images:[...business.media.filter(m=>m.kind==='cover'),...business.media.filter(m=>m.kind==='gallery')].map(m=>homeMediaUrl(m.id)).filter((url):url is string=>!!url)};
}
export function syntheticProfile(slug:string,locale:Locale,category:string):ProfileModel|null{
  const p=providers.find(p=>p.id===slug);if(!p)return null;
  return {id:p.id,slug:p.id,name:p.name,description:p.description[locale],categoryId:p.category,categorySlug:p.category,categoryName:{en:category,el:category},status:'published',verificationState:'unverified',reviewCount:0,averageRating:null,publicContact:{phone:'',email:'',website:''},location:null,media:[],synthetic:true,images:[photos[p.image]!],
    services:p.services.map(s=>({id:s.id,name:s.name[locale],description:'',categoryId:p.category,priceCents:s.priceCents,durationMinutes:s.minutes,locationIds:['preview-location'],staffIds:s.staffIds})),staff:p.staff.map(s=>({id:s.id,name:s.name,serviceIds:p.services.filter(v=>v.staffIds.includes(s.id)).map(v=>v.id),locationIds:['preview-location']})),staffRoles:Object.fromEntries(p.staff.map(s=>[s.id,s.role[locale]]))};
}
