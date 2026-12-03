import {BusinessReviews} from '../../src/account/customer-account';
import { requireAccess } from '../../src/auth/server';
import { notFound } from 'next/navigation';
export const metadata = { title: 'Administration preview' };
export default async function Page() { const access = await requireAccess('/admin');if (!access.platformAdmin) notFound();return <BusinessReviews moderation/>; }
