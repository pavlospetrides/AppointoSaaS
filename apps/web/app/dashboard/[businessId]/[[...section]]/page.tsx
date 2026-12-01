import { notFound } from 'next/navigation';
import { Workspace } from '../../../../src/features/workspace';
import type { WorkspaceView } from '../../../../src/features/workspace';
import { requireAccess } from '../../../../src/auth/server';
import { TenantControls } from '../../../../src/auth/invitations';
import { BusinessEditor } from '../../../../src/business/editor';
const views = ['calendar','services','staff','customers','profile','analytics','settings'];
export const metadata = { title: 'Business workspace',robots:{index:false,follow:false} };
export const dynamic='force-dynamic';
export default async function Page({ params }: { params: Promise<{ businessId: string; section?: string[] }> }) {
  const { businessId,section } = await params;
  if (section && (section.length > 1 || !views.includes(section[0]!))) notFound();
  if (businessId === 'demo') return <Workspace view={(section?.[0] ?? 'overview') as WorkspaceView} />;
  if (!/^[a-f0-9-]{36}$/.test(businessId)) notFound();
  const access = await requireAccess(`/dashboard/${businessId}`);
  const member = access.memberships.find(m=>m.businessId === businessId);
  if (!member && !access.platformAdmin) notFound();
  if(!section || section[0]==='profile' || section[0]==='settings'){
    if(member?.role!=='owner')return <><TenantControls businessId={businessId} access={access} /><UnavailableWorkspace businessId={businessId} canEdit={false} /></>;
    return <><TenantControls businessId={businessId} access={access} /><BusinessEditor businessId={businessId} key={businessId} /></>;
  }
  return <><TenantControls businessId={businessId} access={access} /><UnavailableWorkspace businessId={businessId} canEdit={member?.role==='owner'} /></>;
}
import { UnavailableWorkspace } from '../../../../src/business/workspace-unavailable';
