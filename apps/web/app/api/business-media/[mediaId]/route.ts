import { deliverMedia } from '../../../../src/business/media-server';
export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{mediaId:string}>}){return deliverMedia((await params).mediaId);}
