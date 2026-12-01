import { requireAccess } from '../../src/auth/server';
import { Onboarding } from '../../src/auth/account-panel';
export default async function Page() { await requireAccess('/onboarding');return <Onboarding />; }
