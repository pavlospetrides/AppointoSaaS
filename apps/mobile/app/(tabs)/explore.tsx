import { useLocalSearchParams } from 'expo-router';
import type { Category } from '@rantelio/preview';
import { ExploreScreen } from '../../src/features/discovery';
import { LiveCatalogue } from '../../src/features/catalogue';
import { useCatalogueMode } from '../../src/lib/catalogue-mode';
import {CategoryDiscovery} from '../../src/features/category-discovery';
import {marketplaceQuerySchema} from '@rantelio/contracts';
import {usePreview} from '../../src/lib/preview-context';
export default function Page(){
 const {query,category,categoryEntry,discovery}=useLocalSearchParams<{query?:string;category?:string;categoryEntry?:string;discovery?:string}>();
 const synthetic=useCatalogueMode()==='synthetic';const {city}=usePreview();
 if(categoryEntry!==undefined)return <CategoryDiscovery key={`${categoryEntry}:${discovery}`} entry={categoryEntry} discovery={discovery} synthetic={synthetic}/>;
 if(synthetic){
  let parsed;
  try{parsed=marketplaceQuerySchema.parse(discovery?JSON.parse(discovery):{search:query??'',category:category??'',city});}catch{/* Render invalid state outside the parser boundary. */}
  if(!parsed)return <CategoryDiscovery entry={category} discovery={discovery} synthetic/>;
  if(parsed.category&&!['hair','fitness','learning','pets'].includes(parsed.category))return <CategoryDiscovery entry={parsed.category} discovery={JSON.stringify(parsed)} synthetic/>;
  return <ExploreScreen key={JSON.stringify(parsed)} initialQuery={parsed.search} initialCategory={(parsed.category||'all') as Category|'all'} initialCity={parsed.city.toLowerCase()} initialMaxPriceCents={parsed.maxPriceCents}/>;
 }
 return <LiveCatalogue key={`${query??''}-${category??''}`} initialQuery={typeof query==='string'?query:''} initialCategory={typeof category==='string'?category:''}/>;
}
