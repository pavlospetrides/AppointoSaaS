import {nativeResponse} from '../../../../src/auth/request-client';
import { deliverMedia } from '../../../../src/business/media-server';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{mediaId:string}>}){const id=(await params).mediaId;return nativeResponse(request,()=>deliverMedia(id,request));}

export const OPTIONS=(request:Request)=>nativeResponse(request,async()=>new Response(null));
