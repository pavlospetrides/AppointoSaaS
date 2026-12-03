import { Explore } from '../../src/features/explore';
import { BusinessDirectory } from '../../src/business/directory';
export const metadata = { title: 'Explore local services' };
export default async function Page({searchParams}:{searchParams:Promise<{preview?:string;discovery?:string}>}) { const p=await searchParams;return p.preview==='synthetic'?<Explore />:<BusinessDirectory initialDiscovery={p.discovery}/>; }
