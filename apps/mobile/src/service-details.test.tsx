import {screen,userEvent} from '@testing-library/react-native';
import {renderRouter} from 'expo-router/testing-library';
import {Text} from 'react-native';
import {getPublicBusiness,searchAvailableAppointments} from '@rantelio/api-client';
import {ServiceDetailsScreen} from './features/service-details';
import {PreviewProvider} from './lib/preview-context';
import {fixtureBusiness,fixtureOption} from '../../../tests/e2e/customer-booking-fixture';
jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),getPublicBusiness:jest.fn(),searchAvailableAppointments:jest.fn()}));
const service={id:fixtureOption.serviceId,name:'Actual service',description:'Actual details',categoryId:fixtureBusiness.categoryId,priceCents:1890,durationMinutes:30,locationIds:[fixtureOption.locationId],staffIds:[fixtureOption.staffId]};
beforeEach(()=>{jest.clearAllMocks();jest.mocked(getPublicBusiness).mockResolvedValue({...fixtureBusiness,services:[service]});});
async function render(serviceId=service.id,locationId?:string){return renderRouter({index:()=> <PreviewProvider><ServiceDetailsScreen slug={fixtureBusiness.slug}/></PreviewProvider>,'business/[slug]':()=> <Text>Profile destination</Text>,'booking/[slug]/service':()=> <Text>Booking destination</Text>},{initialUrl:`/?serviceId=${serviceId}${locationId?`&locationId=${locationId}`:""}`});}
it('shows actual selected service data without per-card availability requests',async()=>{
  await render();expect(await screen.findByText('Actual service')).toBeOnTheScreen();
  expect(screen.getByText('Actual details')).toBeOnTheScreen();
  expect(searchAvailableAppointments).not.toHaveBeenCalled();
});
it('continues through the existing route with the exact service and location',async()=>{
  await render();await screen.findByText('Actual service');
  await userEvent.press(screen.getByRole('link',{name:'Continue to booking'}));
  expect(screen).toHavePathname(`/booking/${fixtureBusiness.slug}/service`);
  expect(screen).toHaveSearchParams({slug:fixtureBusiness.slug,serviceId:service.id,locationId:fixtureOption.locationId});
});
it('does not substitute another service when a deep link points to a foreign identifier',async()=>{
  await render('foreign-service');
  expect(await screen.findByText('Booking is not available for this service.')).toBeOnTheScreen();
  expect(screen.queryByRole('link',{name:'Continue to booking'})).toBeNull();
});

it('retains the originating branch when closed before the public request completes',async()=>{
 jest.mocked(getPublicBusiness).mockReturnValue(new Promise(()=>{}));
 await render(service.id,fixtureOption.locationId);
 await userEvent.press(screen.getByRole('button',{name:'Close service details'}));
 expect(screen).toHavePathname(`/business/${fixtureBusiness.slug}`);
 expect(screen).toHaveSearchParams({slug:fixtureBusiness.slug,locationId:fixtureOption.locationId});
});
it('retains the originating branch when closed after the public request fails',async()=>{
 jest.mocked(getPublicBusiness).mockRejectedValue(new Error('offline'));
 await render(service.id,fixtureOption.locationId);
 await screen.findByText('We could not load businesses. Check your connection and try again.');
 await userEvent.press(screen.getByRole('button',{name:'Close service details'}));
 expect(screen).toHaveSearchParams({slug:fixtureBusiness.slug,locationId:fixtureOption.locationId});
});
