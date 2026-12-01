import { Explore } from '../../src/features/explore';
import { BusinessDirectory } from '../../src/business/directory';
export const metadata = { title: 'Explore local services' };
export default async function Page({searchParams}:{searchParams:Promise<{preview?:string}>}) { return (await searchParams).preview==='synthetic'?<Explore />:<BusinessDirectory />; }
