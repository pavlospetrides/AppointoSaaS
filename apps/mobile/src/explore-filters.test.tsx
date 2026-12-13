import {userEvent} from '@testing-library/react-native';
import {renderRouter,screen} from 'expo-router/testing-library';
import {Text} from 'react-native';
import {ExploreFilters} from './features/explore-filters';
import {PreviewProvider} from './lib/preview-context';
import {previewPlatformCategories} from '@rantelio/preview';
import {listPlatformCategories} from '@rantelio/api-client';
jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),listPlatformCategories:jest.fn()}));
beforeEach(()=>{jest.mocked(listPlatformCategories).mockResolvedValue([...previewPlatformCategories]);});
const render=(query:object={city:'Nicosia',search:'haircut'})=>renderRouter({'explore-filters':()=> <PreviewProvider><ExploreFilters synthetic={false}/></PreviewProvider>,explore:()=> <Text>Returned to search</Text>},{initialUrl:`/explore-filters?discovery=${encodeURIComponent(JSON.stringify(query))}`});
it('applies draft prices and times atomically while retaining search and city',async()=>{
 const view=await render();await screen.findByText('Maximum price');
 await userEvent.type(screen.getByLabelText('Custom maximum (€)'),'15.05');
 await userEvent.press(screen.getByRole('radio',{name:'Morning · 09:00–12:00'}));
 expect(screen).toHavePathname('/explore-filters');
 await userEvent.press(screen.getByRole('button',{name:'Apply filters'}));
 expect(screen).toHavePathname('/explore');
 const q=JSON.parse(view.getSearchParams().discovery as string);expect(q).toMatchObject({search:'haircut',city:'Nicosia',maxPriceCents:1505,timeFrom:'09:00',timeTo:'12:00',cursor:null});
});
it('rejects invalid custom prices and leaves draft available for correction',async()=>{
 await render();await userEvent.type(screen.getByLabelText('Custom maximum (€)'),'15.001');await userEvent.press(screen.getByRole('button',{name:'Apply filters'}));expect(screen).toHavePathname('/explore-filters');expect(screen.getByRole('alert')).toBeOnTheScreen();
});
it('resets draft defaults without modifying route until Apply and disables distance without origin',async()=>{
 const view=await render({city:'Nicosia',search:'haircut',maxPriceCents:1500,availableOnly:true,sort:'price'});
 expect(screen.getByRole('radio',{name:'Distance'})).toBeDisabled();
 await userEvent.press(screen.getByRole('button',{name:'Reset filters'}));
 expect(JSON.parse(view.getSearchParams().discovery as string).maxPriceCents).toBe(1500);
 await userEvent.press(screen.getByRole('button',{name:'Apply filters'}));expect(JSON.parse(view.getSearchParams().discovery as string)).toMatchObject({city:'Nicosia',search:'haircut',maxPriceCents:null,availableOnly:false,sort:'relevance'});
});
it('reveals an applied custom date range when filters reopen',async()=>{
 await render({city:'Nicosia',dateFrom:'2026-12-20',dateTo:'2026-12-22'});
 expect(screen.getByRole('radio',{name:'Choose dates'})).toBeChecked();expect(screen.getByTestId('explore-date-2026-12-22')).toBeOnTheScreen();
});
