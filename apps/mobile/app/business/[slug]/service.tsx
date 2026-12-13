import {providers} from '@rantelio/preview';
import {useLocalSearchParams} from 'expo-router';
import {ServiceDetailsScreen} from '../../../src/features/service-details';
import {useCatalogueMode} from '../../../src/lib/catalogue-mode';
export default function Page(){const {slug}=useLocalSearchParams<{slug:string}>();const synthetic=useCatalogueMode()==='synthetic';return <ServiceDetailsScreen slug={slug} synthetic={synthetic}/>;}

export function generateStaticParams(){return providers.map(p=>({slug:p.id}));}
