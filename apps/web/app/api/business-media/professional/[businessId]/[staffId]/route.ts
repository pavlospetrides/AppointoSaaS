import {nativeResponse} from '../../../../../../src/auth/request-client';
import {deliverProfessionalAvatar} from '../../../../../../src/business/media-server';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{businessId:string;staffId:string}>}){
 const {businessId,staffId}=await params;
 return nativeResponse(request,()=>deliverProfessionalAvatar(businessId,staffId,request));
}
