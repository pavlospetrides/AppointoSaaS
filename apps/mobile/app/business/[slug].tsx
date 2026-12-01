import { useLocalSearchParams } from 'expo-router';
import { BusinessScreen } from '../../src/features/booking';
import { providers } from '@rantelio/preview';
import { LiveBusiness } from '../../src/features/catalogue';
import { useCatalogueMode } from '../../src/lib/catalogue-mode';
export function generateStaticParams() { return providers.map(p => ({ slug:p.id })); }
export default function Page() { const { slug } = useLocalSearchParams<{ slug:string }>();return useCatalogueMode()==='synthetic'?<BusinessScreen id={slug}/>:<LiveBusiness key={slug} slug={slug}/>; }
