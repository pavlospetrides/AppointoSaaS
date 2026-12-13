import {ExploreFilters} from '../src/features/explore-filters';
import {useCatalogueMode} from '../src/lib/catalogue-mode';
export default function Page(){return <ExploreFilters synthetic={useCatalogueMode()==='synthetic'}/>;}
