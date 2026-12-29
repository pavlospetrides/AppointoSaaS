import {nativeResponse} from '../../../src/auth/request-client';
import { uploadMedia,deleteMedia,mediaReadiness } from '../../../src/business/media-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const GET=()=>mediaReadiness();
export const POST=(request:Request)=>nativeResponse(request,uploadMedia);
export const DELETE=(request:Request)=>nativeResponse(request,deleteMedia);
export const OPTIONS=(request:Request)=>nativeResponse(request,uploadMedia);
