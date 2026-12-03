import { catalogueQuerySchema } from '@rantelio/contracts';
import { listPublicBusinesses,listPublicCategories,listMarketplaceCategories } from '@rantelio/api-client';
import { serverAuth } from '../../../src/auth/server';
export async function GET(request:Request){
  const params=new URL(request.url).searchParams;
  const parsed=catalogueQuerySchema.safeParse({search:params.get('search')??'',city:params.get('city')??'',category:params.get('category')??'',limit:params.has('limit')?Number(params.get('limit')):24,offset:params.has('offset')?Number(params.get('offset')):0});
  const headers={'Cache-Control':'no-store'};
  if(!parsed.success)return Response.json({error:'VALIDATION'},{status:400,headers});
  try{
    const client=await serverAuth();if(!client)return Response.json({error:'TEMPORARY_FAILURE'},{status:503,headers});
    if(params.get('marketplaceCategories')==='1')return Response.json({categories:await listMarketplaceCategories(client,request.signal)},{headers});
    const [businesses,categories]=await Promise.all([listPublicBusinesses(client,parsed.data),listPublicCategories(client)]);
    return Response.json({businesses,categories},{headers});
  }catch{return Response.json({error:'TEMPORARY_FAILURE'},{status:503,headers});}
}
