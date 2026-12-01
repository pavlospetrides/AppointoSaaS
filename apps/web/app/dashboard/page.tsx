import { redirect } from 'next/navigation';
import { requireAccess } from '../../src/auth/server';
export default async function Page() { const access = await requireAccess('/dashboard');redirect(access.memberships[0] ? `/dashboard/${access.memberships[0].businessId}`:'/onboarding'); }
