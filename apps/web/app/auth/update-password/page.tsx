import { requireAccess } from '../../../src/auth/server';
import { Account } from '../../../src/features/account';
export default async function Page() { await requireAccess();return <Account mode="updatePassword" />; }
