import { useLocalSearchParams } from 'expo-router';
import { BookingScreen } from '../../../src/features/booking';
import { providers } from '@rantelio/preview';
export function generateStaticParams() { return providers.map(p => ({ providerId:p.id })); }
export default function Page() { const { providerId } = useLocalSearchParams<{ providerId:string }>(); return <BookingScreen id={providerId} step="service" />; }
