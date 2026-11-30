import { useLocalSearchParams } from 'expo-router';
import { BusinessScreen } from '../../src/features/booking';
import { providers } from '@rantelio/preview';
export function generateStaticParams() { return providers.map(p => ({ slug:p.id })); }
export default function Page() { const { slug } = useLocalSearchParams<{ slug:string }>(); return <BusinessScreen id={slug} />; }
