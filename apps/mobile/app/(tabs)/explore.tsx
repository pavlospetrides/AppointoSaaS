import {Explore} from '../../src/features/explore';
import {useCatalogueMode} from '../../src/lib/catalogue-mode';
export default function Page(){return <Explore synthetic={useCatalogueMode()==='synthetic'}/>;}
