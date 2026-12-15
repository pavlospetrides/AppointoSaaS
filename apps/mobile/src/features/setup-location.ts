import {Platform} from 'react-native';
import * as Location from 'expo-location';
import {authClient} from '../lib/auth-client';
import {businessWebUrl} from './business-onboarding-model';
export async function detectBusinessLocation(business:string,locale:'en'|'el'='en'){
 const permission=await Location.requestForegroundPermissionsAsync();if(permission.status!=='granted')throw Error('LOCATION_DENIED');
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  const result=await Promise.race([Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('LOCATION_TIMEOUT')),15000);})]);
  const {latitude,longitude}=result.coords;let address='',city='',district='';
  try{
   if(Platform.OS==='web'){
    const url=businessWebUrl('/api/business-location'),session=await authClient?.auth.getSession();if(!url||!session?.data.session)throw Error('UNAVAILABLE');
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.data.session.access_token}`},body:JSON.stringify({businessId:business,latitude,longitude,locale}),signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('UNAVAILABLE');const data=await response.json();address=data.address;city=data.city;district=data.district;
   }else{const places=await Location.reverseGeocodeAsync({latitude,longitude}),place=places[0];if(place){address=[place.streetNumber,place.street].filter(Boolean).join(' ')||place.name||'';city=place.city||place.subregion||'';district=place.region||place.subregion||'';}}
  }catch{/* Genuine coordinates remain available for address confirmation. */}
  return {latitude,longitude,address,city,district,timezone:'Europe/Nicosia' as const};
 }finally{clearTimeout(timer);}
}
