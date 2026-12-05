import {AdminPortal} from '../../src/insights/admin';
import { requireAccess,serverAuth } from '../../src/auth/server';
import { notFound } from 'next/navigation';
export const metadata = { title: 'Platform administration',robots:{index:false,follow:false} };
export const dynamic='force-dynamic';
export default async function Page() { const access = await requireAccess('/admin');if (!access.platformAdmin) notFound();const client=await serverAuth();const gate=await client?.rpc('admin_console',{payload:{operation:'access',expectedActorId:access.profile.id}});if(!gate||gate.error)notFound();return <AdminPortal/>; }
