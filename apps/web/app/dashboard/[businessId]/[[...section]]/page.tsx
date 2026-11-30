import { notFound } from 'next/navigation';
import { Workspace } from '../../../../src/features/workspace';
import type { WorkspaceView } from '../../../../src/features/workspace';
const views = ['calendar','services','staff','customers','profile','analytics','settings'];
export const metadata = { title: 'Business workspace preview' };
export function generateStaticParams() { return [{ businessId:'demo', section:[] }, ...views.map(view => ({ businessId:'demo', section:[view] }))]; }
export default async function Page({ params }: { params: Promise<{ businessId: string; section?: string[] }> }) {
  const { businessId,section } = await params;
  if (businessId !== 'demo' || (section && (section.length > 1 || !views.includes(section[0]!)))) notFound();
  return <Workspace view={(section?.[0] ?? 'overview') as WorkspaceView} />;
}
