import {screen,userEvent} from '@testing-library/react-native';
import {renderRouter} from 'expo-router/testing-library';
import {Text} from 'react-native';
import {getPublicBusiness,getMarketplaceProfile,searchAvailableAppointments,publicReviews} from '@rantelio/api-client';
import {BusinessProfileScreen} from './features/business-profile';
import {PreviewProvider} from './lib/preview-context';
import {fixtureBusiness,fixtureOption} from '../../../tests/e2e/customer-booking-fixture';

jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>({access:null,loading:false})}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),getPublicBusiness:jest.fn(),getMarketplaceProfile:jest.fn(),searchAvailableAppointments:jest.fn(),publicReviews:jest.fn()}));
const service={id:fixtureOption.serviceId,name:'Actual haircut',description:'A real public service description',categoryId:fixtureBusiness.categoryId,priceCents:1890,durationMinutes:30,locationIds:[fixtureOption.locationId],staffIds:[fixtureOption.staffId]};
const business={...fixtureBusiness,services:[service],staff:[{id:fixtureOption.staffId,name:'Public name',serviceIds:[service.id],locationIds:[fixtureOption.locationId]}]};
async function render(){return renderRouter({index:()=> <PreviewProvider><BusinessProfileScreen slug={business.slug}/></PreviewProvider>,'business/[slug]/service':()=> <Text>Service sheet</Text>,'booking/[slug]/service':()=> <Text>Booking flow</Text>},{initialUrl:'/'});}
beforeEach(()=>{jest.clearAllMocks();jest.mocked(getPublicBusiness).mockResolvedValue(business);jest.mocked(getMarketplaceProfile).mockResolvedValue(null);jest.mocked(searchAvailableAppointments).mockResolvedValue({offers:[],nextCursor:null});jest.mocked(publicReviews).mockResolvedValue({average:null,count:0,reviews:[],nextOffset:null});});

it('shows public profile data, accurate service fields and honest missing-photo/review states',async()=>{
  await render();expect(await screen.findByText(business.name)).toBeOnTheScreen();
  expect(screen.getByText('Actual haircut')).toBeOnTheScreen();
  expect(screen.getByText('A real public service description')).toBeOnTheScreen();
  expect(screen.getByText('Public name')).toBeOnTheScreen();
  expect(screen.getByText('No business photos yet')).toBeOnTheScreen();
  expect(screen.queryByText('Verified')).toBeNull();
  expect(await screen.findAllByText('No reviews yet')).not.toHaveLength(0);
});
it('opens details with the exact returned service and location identifiers',async()=>{
  await render();await screen.findByText(business.name);
  await userEvent.press(screen.getByRole('link',{name:'View availability: Actual haircut'}));
  expect(screen).toHavePathname(`/business/${business.slug}/service`);
  expect(screen).toHaveSearchParams({slug:business.slug,serviceId:service.id,locationId:fixtureOption.locationId});
});
it('sticky booking action uses the existing service-selection route',async()=>{
  await render();await screen.findByText(business.name);
  await userEvent.press(screen.getByRole('link',{name:'Book appointment'}));
  expect(screen).toHavePathname(`/booking/${business.slug}/service`);
});
it('does not advertise a booking action when no eligible service exists',async()=>{
  jest.mocked(getPublicBusiness).mockResolvedValue({...business,services:[]});
  await render();await screen.findByText(business.name);
  expect(screen.queryByRole('link',{name:'Book appointment'})).toBeNull();
  expect(screen.getAllByText('No bookable services yet')).not.toHaveLength(0);
});

it('keeps the public profile usable when logo metadata exists but the API origin is missing',async()=>{
 const previous=process.env.EXPO_PUBLIC_SITE_URL;process.env.EXPO_PUBLIC_SITE_URL='';
 try{jest.mocked(getPublicBusiness).mockResolvedValue({...business,media:[{id:'90000000-0000-4000-8000-000000000099',kind:'logo'}]});await render();await screen.findByText(business.name);expect(screen.queryByLabelText(`${business.name} logo`)).toBeNull();expect(screen.getByText('No business photos yet')).toBeTruthy();}finally{if(previous===undefined)delete process.env.EXPO_PUBLIC_SITE_URL;else process.env.EXPO_PUBLIC_SITE_URL=previous;}
});
