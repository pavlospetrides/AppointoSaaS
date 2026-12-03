import { Explore } from '../../src/features/explore';
import {FavoritesPage} from '../../src/account/customer-account';
export const metadata = { title: 'Favorites' };
export default async function Page({searchParams}:{searchParams:Promise<{preview?:string}>}) { return (await searchParams).preview==='synthetic'?<Explore savedOnly />:<FavoritesPage/>; }
