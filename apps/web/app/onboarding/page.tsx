import { listPublicCategories } from '@rantelio/api-client';
import {z} from 'zod';
import { requireAccess,serverAuth } from '../../src/auth/server';
import { BusinessOnboarding } from '../../src/business/onboarding';
import { BusinessUnavailable } from '../../src/business/unavailable';
export const dynamic='force-dynamic';
export const metadata={title:'Business onboarding',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{businessId?:string;step?:string;new?:string}>}) {
  const access=await requireAccess('/onboarding');const query=await searchParams;
  const businessId=query.businessId??(query.new==='1'?'':access.memberships.length===1&&access.memberships[0]?.role==='owner'?access.memberships[0].businessId:'');
  if(businessId&&(!z.uuid().safeParse(businessId).success||!access.memberships.some(m=>m.businessId===businessId&&m.role==='owner')))return <BusinessUnavailable/>;
  const client=await serverAuth();if(!client)return <BusinessUnavailable />;
  let categories;
  try{categories=await listPublicCategories(client);}catch{return <BusinessUnavailable />;}
  const step=Number(query.step);
  return <BusinessOnboarding categories={categories} initialBusinessId={businessId} initialStep={Number.isInteger(step)&&step>=1&&step<=7?step:undefined} />;
}
