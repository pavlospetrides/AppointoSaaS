import { useLocalSearchParams } from 'expo-router';
import type { Category } from '@rantelio/preview';
import { ExploreScreen } from '../../src/features/discovery';
export default function Page() { const { query,category } = useLocalSearchParams<{ query?:string; category?:string }>(); const valid = ['hair','fitness','learning','pets'].includes(category ?? '') ? category as Category : 'all'; return <ExploreScreen key={`${query ?? ''}-${valid}`} initialQuery={typeof query === 'string' ? query : ''} initialCategory={valid} />; }
