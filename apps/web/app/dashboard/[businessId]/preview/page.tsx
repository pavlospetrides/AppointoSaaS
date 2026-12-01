import { notFound } from 'next/navigation';
import { ownerBusinessSchema } from '@rantelio/contracts';
import { requireAccess,serverAuth } from '../../../../src/auth/server';
import { BusinessProfile } from '../../../../src/business/public-profile';
export const dynamic='force-dynamic';
export const metadata={title:'Private business profile preview',robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{businessId:string}>}){
  const {businessId}=await params;
  const access=await requireAccess(`/dashboard/${businessId}/preview`);
  if(!access.memberships.some(member=>member.businessId===businessId&&member.role==='owner'))notFound();
  const client=await serverAuth();if(!client)notFound();
  const {data,error}=await client.rpc('get_owner_business',{business:businessId});
  const parsed=ownerBusinessSchema.safeParse(data);if(error||!parsed.success)notFound();
  return <BusinessProfile business={parsed.data} privatePreview />;
}
