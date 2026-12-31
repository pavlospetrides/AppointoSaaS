import {screen,userEvent,waitFor} from '@testing-library/react-native';
import {renderRouter} from 'expo-router/testing-library';
import {Explore} from './features/explore';
import {PreviewProvider} from './lib/preview-context';
import {listPlatformCategories,searchMarketplace} from '@rantelio/api-client';
import {previewPlatformCategories} from '@rantelio/preview';
import {fixtureBusiness,fixtureOffer,fixtureOption} from '../../../tests/e2e/customer-booking-fixture';
jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>({access:null,loading:false})}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),listPlatformCategories:jest.fn(),searchMarketplace:jest.fn()}));
const result={business:fixtureBusiness,service:{id:fixtureOption.serviceId,name:fixtureOption.serviceName,priceCents:1500,durationMinutes:30},location:{id:fixtureOption.locationId,address:fixtureOption.address,city:'Limassol',district:'Limassol'},offer:null,distanceMeters:null};
beforeEach(()=>{jest.clearAllMocks();jest.mocked(listPlatformCategories).mockResolvedValue([...previewPlatformCategories]);jest.mocked(searchMarketplace).mockResolvedValue({results:[result],nextCursor:null,state:'results'});});
const render=(url='/explore')=>renderRouter({explore:()=> <PreviewProvider><Explore synthetic={false}/></PreviewProvider>},{initialUrl:url});
it('shows all permanent categories in authoritative order without searching until submission',async()=>{
 await render();await screen.findByRole('button',{name:'Nutritionists'});
 expect(screen.getAllByTestId(/^explore-category-(?!grid$)/).map(x=>x.props.testID)).toEqual(previewPlatformCategories.map(c=>`explore-category-${c.slug}`));
 await userEvent.type(screen.getByLabelText('Services or businesses'),'κούρεμα');expect(searchMarketplace).not.toHaveBeenCalled();
 await userEvent.press(screen.getByRole('button',{name:'Search'}));
 await screen.findByText(fixtureBusiness.name);expect(searchMarketplace).toHaveBeenLastCalledWith(expect.anything(),expect.objectContaining({search:'κούρεμα',city:'',district:'Limassol',cursor:null}),expect.any(AbortSignal));
});
it('shows only genuine service data and availability action without an offer',async()=>{
 await render('/explore?query=haircut');await screen.findByText(fixtureBusiness.name);
 expect(screen.getByText('Fictional haircut')).toBeOnTheScreen();expect(screen.getByRole('link',{name:'View availability'})).toBeOnTheScreen();
 expect(screen.queryByText('Book now')).toBeNull();expect(screen.queryByText('Verified')).toBeNull();
});
it('shows an actual returned offer and synchronized quick-filter requests',async()=>{
 jest.mocked(searchMarketplace).mockResolvedValue({results:[{...result,offer:fixtureOffer}],nextCursor:null,state:'results'});
 await render('/explore?query=haircut');await screen.findByText(fixtureBusiness.name);
 expect(screen.getByRole('link',{name:'Book now'})).toBeOnTheScreen();
 await userEvent.press(screen.getByRole('button',{name:'Under €15'}));
 await waitFor(()=>expect(searchMarketplace).toHaveBeenLastCalledWith(expect.anything(),expect.objectContaining({maxPriceCents:1499,cursor:null}),expect.any(AbortSignal)));
});
it('never runs a malformed category link as an unrestricted search',async()=>{
 await render('/explore?category=unregistered');await screen.findByText('These search details are invalid. Review your filters before searching.');expect(searchMarketplace).not.toHaveBeenCalled();
 expect(screen.getByRole('button',{name:'Filters'})).toBeDisabled();expect(screen.getByRole('button',{name:'Today'})).toBeDisabled();expect(screen.getByLabelText('Services or businesses').props.editable).toBe(false);
});
