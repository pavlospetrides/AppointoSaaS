import { notFound } from 'next/navigation';
import { providers } from '@rantelio/preview';
import { Booking } from '../../../src/features/booking';
import { businessSlugSchema } from '@rantelio/contracts';
import { getPublicBusiness } from '@rantelio/api-client';
import { serverAuth } from '../../../src/auth/server';
import { BusinessProfile } from '../../../src/business/public-profile';
export const dynamic='force-dynamic';
type Props={params:Promise<{slug:string}>;searchParams:Promise<{preview?:string}>};
export async function generateMetadata({params,searchParams}:Props){
  const {slug}=await params;
  if((await searchParams).preview==='synthetic')return {title:'Business & booking preview',robots:{index:false,follow:false}};
  if(!businessSlugSchema.safeParse(slug).success)return {title:'Business not found',robots:{index:false,follow:false}};
  try{
    const client=await serverAuth();const business=client?await getPublicBusiness(client,slug):null;
    return business?{title:business.name,description:business.description.slice(0,160)}:{title:'Business not found',robots:{index:false,follow:false}};
  }catch{return {title:'Business information unavailable',robots:{index:false,follow:false}};}
}
export default async function Page({ params,searchParams }: Props) {
  const { slug } = await params;
  if((await searchParams).preview==='synthetic'){
    if (!providers.some(p => p.id === slug)) notFound();
    return <Booking providerId={slug} key={slug} />;
  }
  if(!businessSlugSchema.safeParse(slug).success)notFound();
  const client=await serverAuth();
  if(!client)return <BusinessUnavailable />;
  let business;
  try{business=await getPublicBusiness(client,slug);}catch{return <BusinessUnavailable />;}
  if(!business)notFound();
  return <BusinessProfile business={business} />;
}
import { BusinessUnavailable } from '../../../src/business/unavailable';
