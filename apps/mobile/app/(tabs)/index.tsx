import { HomeScreen } from '../../src/features/discovery';
import { LiveCatalogue } from '../../src/features/catalogue';
import { useCatalogueMode } from '../../src/lib/catalogue-mode';
export default function Page(){return useCatalogueMode()==='synthetic'?<HomeScreen/>:<LiveCatalogue home/>;}
