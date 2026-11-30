import { notFound } from 'next/navigation';
import { providers } from '@rantelio/preview';
import { Booking } from '../../../src/features/booking';
export const metadata = { title: 'Business & booking preview' };
export function generateStaticParams() { return providers.map(p => ({ slug: p.id })); }
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!providers.some(p => p.id === slug)) notFound();
  return <Booking providerId={slug} key={slug} />;
}
