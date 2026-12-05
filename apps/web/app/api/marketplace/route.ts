import {marketplaceQuerySchema} from '@rantelio/contracts';
import {searchMarketplace,getMarketplaceProfile} from '@rantelio/api-client';
import {serverAuth} from '../../../src/auth/server';
export async function GET(request:Request){
 const headers={'Cache-Control':'no-store'};const p=new URL(request.url).searchParams;
 try{
  const client=await serverAuth();if(!client)return Response.json({error:'TEMPORARY_FAILURE'},{status:503,headers});
  if(p.has('profile'))return Response.json(await getMarketplaceProfile(client,p.get('profile')!,request.signal),{headers});
  let input:unknown;try{input=JSON.parse(p.get('filters')??'{}');}catch{return Response.json({error:'VALIDATION'},{status:400,headers});}
  const parsed=marketplaceQuerySchema.safeParse(input);if(!parsed.success)return Response.json({error:'VALIDATION'},{status:400,headers});
  return Response.json(await searchMarketplace(client,parsed.data,request.signal),{headers});
 }catch(error){return error instanceof Error&&error.message==='RATE_LIMITED'?Response.json({error:'RATE_LIMITED'},{status:429,headers}):Response.json({error:'TEMPORARY_FAILURE'},{status:503,headers});}
}
