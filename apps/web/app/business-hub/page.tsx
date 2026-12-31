import {requireAccess,serverAuth} from '../../src/auth/server';
import {ownerBusinessSchema,operationalWorkspaceSchema} from '@rantelio/contracts';
import {onboardingStep} from '@rantelio/domain';
import {BusinessHub} from '../../src/business/hub';
export const dynamic='force-dynamic';
export const metadata={title:'My business',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{saved?:string}>}){
 const access=await requireAccess('/business-hub'),client=await serverAuth();
 const summaries:Record<string,{status:'draft'|'pending'|'published'|'suspended';step:number}>={};
 if(client)await Promise.all(access.memberships.filter(m=>m.role==='owner').map(async m=>{
  const [b,w]=await Promise.all([client.rpc('get_owner_business',{business:m.businessId}),client.rpc('get_operational_workspace',{business:m.businessId})]);
  const profile=ownerBusinessSchema.safeParse(b.data),workspace=operationalWorkspaceSchema.safeParse(w.data);
  if(!b.error&&!w.error&&profile.success&&workspace.success)summaries[m.businessId]={status:profile.data.status,step:onboardingStep(profile.data,workspace.data)};
 }));
 return <BusinessHub access={access} summaries={summaries} saved={(await searchParams).saved!==undefined}/>;
}
