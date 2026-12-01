import { Workspace } from '../../src/features/workspace';
import { requireAccess } from '../../src/auth/server';
import { notFound } from 'next/navigation';
export const metadata = { title: 'Administration preview' };
export default async function Page() { const access = await requireAccess('/admin');if (!access.platformAdmin) notFound();return <Workspace admin />; }
