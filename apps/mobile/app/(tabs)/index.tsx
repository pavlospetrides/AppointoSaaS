import { LiveHome,SyntheticHome } from '../../src/features/home';
import { useCatalogueMode } from '../../src/lib/catalogue-mode';
export default function Page(){return useCatalogueMode()==='synthetic'?<SyntheticHome/>:<LiveHome/>;}
