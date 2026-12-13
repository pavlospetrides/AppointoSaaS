import {BusinessProfileScreen} from './business-profile';
export {LiveCatalogue} from './marketplace';
export function LiveBusiness({slug}:{slug:string}){return <BusinessProfileScreen slug={slug}/>;}
