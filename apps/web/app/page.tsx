import {Landing} from '../src/features/landing';
import {BusinessDirectory} from '../src/business/directory';
export default async function Page({searchParams}:{searchParams:Promise<{preview?:string;discovery?:string}>}){const p=await searchParams;return p.preview==='synthetic'?<Landing/>:<BusinessDirectory home initialDiscovery={p.discovery}/>;}
