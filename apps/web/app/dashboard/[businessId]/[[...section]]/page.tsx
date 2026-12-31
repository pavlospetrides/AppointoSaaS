import {NotificationInbox} from '../../../../src/notifications/inbox';
import {BusinessInsights} from '../../../../src/insights/business';
import {Header} from '../../../../src/components/ui';
import {BusinessReviews} from '../../../../src/account/customer-account';
import { notFound } from 'next/navigation';
import { Workspace } from '../../../../src/features/workspace';
import type { WorkspaceView } from '../../../../src/features/workspace';
import { requireAccess } from '../../../../src/auth/server';
import { TenantControls } from '../../../../src/auth/invitations';
import { BusinessEditor } from '../../../../src/business/editor';
import { OperationsEditor } from '../../../../src/operations/editor';
import { BusinessCalendar,CalendarAccess } from '../../../../src/calendar/calendar';
const views = ['notifications','reviews','calendar','services','staff','schedules','exceptions','customers','profile','analytics','settings','photos'];
export const metadata = { title: 'Business workspace',robots:{index:false,follow:false} };
export const dynamic='force-dynamic';
export default async function Page({ params }: { params: Promise<{ businessId: string; section?: string[] }> }) {
  const { businessId,section } = await params;
  if (section && (section.length > 1 || !views.includes(section[0]!))) notFound();
  if (businessId === 'demo') return <Workspace view={(section?.[0] ?? 'overview') as WorkspaceView} />;
  if (!/^[a-f0-9-]{36}$/.test(businessId)) notFound();
  const access = await requireAccess(`/dashboard/${businessId}`);
  const member = access.memberships.find(m=>m.businessId === businessId);
  if (!member) notFound();
  if(section?.[0]==='analytics'||section?.[0]==='customers'){if(member.role!=='owner'&&member.role!=='manager')notFound();return <BusinessInsights businessId={businessId} directory={section[0]==='customers'}/>;}
  if(section?.[0]==='notifications'){if(!member)notFound();return <><Header/><main id="main" className="page-container"><NotificationInbox businessId={businessId}/></main></>;}
  if(section?.[0]==='reviews'){if(member?.role!=='owner'&&member?.role!=='manager')notFound();return <BusinessReviews businessId={businessId}/>;}
  if(!section||section[0]==='calendar'||section[0]==='customers')return <><CalendarAccess><TenantControls businessId={businessId} access={access}/></CalendarAccess><BusinessCalendar businessId={businessId} view={!section?'overview':section[0] as 'calendar'|'customers'} key={`${businessId}:${section?.[0]??'overview'}`}/></>;
  if(section&&['services','staff','schedules','exceptions','settings'].includes(section[0]!))return <><TenantControls businessId={businessId} access={access}/><OperationsEditor businessId={businessId} view={section[0]!} key={`${businessId}:${section[0]}`}/></>;
  if(!section || section[0]==='profile'||section[0]==='photos'){
    if(member?.role!=='owner')return <><TenantControls businessId={businessId} access={access} /><UnavailableWorkspace businessId={businessId} canEdit={false} /></>;
    return <><TenantControls businessId={businessId} access={access} /><BusinessEditor businessId={businessId} photosOnly={section?.[0]==='photos'} key={`${businessId}:${section?.[0]}`} /></>;
  }
  return <><TenantControls businessId={businessId} access={access} /><UnavailableWorkspace businessId={businessId} canEdit={member?.role==='owner'} /></>;
}
import { UnavailableWorkspace } from '../../../../src/business/workspace-unavailable';
