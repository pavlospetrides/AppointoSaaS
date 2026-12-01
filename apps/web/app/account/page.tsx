import { requireAccess } from '../../src/auth/server';
import { AccountPanel } from '../../src/auth/account-panel';
export default async function Page() { return <AccountPanel access={await requireAccess()} />; }
