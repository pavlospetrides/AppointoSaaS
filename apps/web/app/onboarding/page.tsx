import { listPublicCategories } from '@rantelio/api-client';
import { requireAccess,serverAuth } from '../../src/auth/server';
import { BusinessOnboarding } from '../../src/business/onboarding';
import { BusinessUnavailable } from '../../src/business/unavailable';
export const dynamic='force-dynamic';
export const metadata={title:'Business onboarding',robots:{index:false,follow:false}};
export default async function Page() {
  await requireAccess('/onboarding');
  const client=await serverAuth();if(!client)return <BusinessUnavailable />;
  let categories;
  try{categories=await listPublicCategories(client);}catch{return <BusinessUnavailable />;}
  return <BusinessOnboarding categories={categories} />;
}
