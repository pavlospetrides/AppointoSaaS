import { useLocalSearchParams } from 'expo-router';
import type { Category } from '@rantelio/preview';
import { ExploreScreen } from '../../src/features/discovery';
import { LiveCatalogue } from '../../src/features/catalogue';
import { useCatalogueMode } from '../../src/lib/catalogue-mode';
export default function Page() { const { query,category } = useLocalSearchParams<{ query?:string; category?:string }>(); const valid = ['hair','fitness','learning','pets'].includes(category ?? '') ? category as Category : 'all';return useCatalogueMode()==='synthetic'?<ExploreScreen key={`${query ?? ''}-${valid}`} initialQuery={typeof query === 'string' ? query : ''} initialCategory={valid} />:<LiveCatalogue key={`${query??''}-${category??''}`} initialQuery={typeof query==='string'?query:''} initialCategory={typeof category==='string'?category:''}/>; }
