import {z} from 'zod';
/** Server use only. No Google SDK, map, Places request, tracking or key in clients. */
export async function googleBusinessAddress(latitude:number,longitude:number,locale:'en'|'el',key:string,fetcher:typeof fetch=fetch){
 if(!key)throw Error('GEOCODER_UNAVAILABLE');
 const url=new URL('https://maps.googleapis.com/maps/api/geocode/json');url.searchParams.set('latlng',`${latitude},${longitude}`);url.searchParams.set('key',key);url.searchParams.set('language',locale);
 const response=await fetcher(url,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error('GEOCODER_UNAVAILABLE');
 const parsed=z.object({status:z.string(),results:z.array(z.object({address_components:z.array(z.object({long_name:z.string(),types:z.array(z.string())}))}))}).parse(await response.json());if(parsed.status!=='OK'||!parsed.results.length)throw Error('GEOCODER_UNAVAILABLE');
 const parts=parsed.results[0]!.address_components,part=(...types:string[])=>types.map(type=>parts.find(p=>p.types.includes(type))?.long_name).find(Boolean)??'';
 return {address:[part('street_number'),part('route','premise')].filter(Boolean).join(' '),city:part('locality','postal_town','sublocality','administrative_area_level_3'),district:part('administrative_area_level_1','administrative_area_level_2')};
}
