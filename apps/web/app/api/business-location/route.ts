import {z} from 'zod';
import {requestClient,trustedMutation,nativeResponse} from '../../../src/auth/request-client';
import {boundedBody} from '../../../src/business/media-server';
import {googleBusinessAddress} from '../../../src/business/geocoding';
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
async function handle(request:Request){
 if(!trustedMutation(request)||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 try{
  const input=z.object({businessId:z.uuid(),latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180),locale:z.enum(['en','el']).default('en')}).strict().parse(JSON.parse((await boundedBody(request,2048)).toString('utf8'))),client=await requestClient(request);if(!client)return reply({error:'FORBIDDEN'},403);
  const owner=await client.rpc('get_owner_business',{business:input.businessId});if(owner.error||!owner.data)return reply({error:'FORBIDDEN'},403);
  // The key stays server-only. No API activation, purchase or live request is
  // made until the founder configures their approved Google Geocoding key.
  return reply(await googleBusinessAddress(input.latitude,input.longitude,input.locale,process.env.GOOGLE_GEOCODING_API_KEY??''));
 }catch{return reply({error:'GEOCODER_UNAVAILABLE'},503);}
}

export const POST=(request:Request)=>nativeResponse(request,handle);
export const OPTIONS=(request:Request)=>nativeResponse(request,handle);
