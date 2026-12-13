import {categoryEntryQuery,categoryDiscoveryHref,clearCategoryQuery,syntheticCategoryResults} from './features/category-discovery-model';
import {screen,userEvent} from '@testing-library/react-native';
import {renderRouter} from 'expo-router/testing-library';
import {useLocalSearchParams} from 'expo-router';
import {Text} from 'react-native';
import {listPlatformCategories,listMarketplaceCategories,searchMarketplace} from '@rantelio/api-client';
import {previewPlatformCategories} from '@rantelio/preview';
import {PreviewProvider} from './lib/preview-context';
import {CategoryDiscovery} from './features/category-discovery';
jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>({access:null,loading:false})}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),listPlatformCategories:jest.fn(),listMarketplaceCategories:jest.fn(),searchMarketplace:jest.fn()}));
beforeEach(()=>{jest.clearAllMocks();jest.mocked(listPlatformCategories).mockResolvedValue([...previewPlatformCategories]);jest.mocked(listMarketplaceCategories).mockResolvedValue([]);jest.mocked(searchMarketplace).mockResolvedValue({results:[],state:'no_businesses',nextCursor:null});});
function renderEntry(discovery=JSON.stringify({category:'nutritionists',city:'Nicosia'})){
 function Entry(){const p=useLocalSearchParams();return p.categoryEntry?<PreviewProvider><CategoryDiscovery entry={p.categoryEntry} discovery={p.discovery}/></PreviewProvider>:<Text>Other services destination</Text>;}
 return renderRouter({index:()=> <Text>Home destination</Text>,explore:Entry},{initialUrl:`/explore?categoryEntry=nutritionists&discovery=${encodeURIComponent(discovery)}`});
}
describe('permanent category navigation',()=>{
 it('preserves city and constraints with exact canonical category identity',()=>{
  const href=categoryDiscoveryHref({city:'Nicosia',maxPriceCents:2500},'nutritionists');
  const params=new URL(href,'https://example.invalid').searchParams;
  expect(params.get('categoryEntry')).toBe('nutritionists');
  expect(categoryEntryQuery(params.get('discovery'),params.get('categoryEntry'))).toMatchObject({city:'Nicosia',category:'nutritionists',maxPriceCents:2500,cursor:null});
 });
 it('fails closed on malformed or mismatched entry constraints',()=>{
  expect(()=>categoryEntryQuery('invalid','nutritionists')).toThrow();
  expect(()=>categoryEntryQuery('{"category":"hair"}','nutritionists')).toThrow();
  expect(()=>categoryEntryQuery('{"category":"nutritionists","maxPriceCents":1.5}','nutritionists')).toThrow();
 });
 it('clears only category and pagination on explicit exploration',()=>{
  expect(clearCategoryQuery({category:'nutritionists',city:'Nicosia',district:'Nicosia',search:'evening',maxPriceCents:2000,cursor:'old'})).toMatchObject({category:'',cursor:null,city:'Nicosia',district:'Nicosia',search:'evening',maxPriceCents:2000});
 });
 it('synthetic unsupported categories stay empty and legacy Hair remains scoped',()=>{
  expect(syntheticCategoryResults({category:'nutritionists',city:'Limassol'})).toEqual([]);
  expect(syntheticCategoryResults({category:'barbers',city:'Limassol'})).toEqual([]);
  expect(syntheticCategoryResults({category:'hair',city:'Limassol'}).every(r=>r.provider.category==='hair')).toBe(true);
 });
});
describe('focused permanent category entry',()=>{
 it('renders the resolved empty category without unrelated providers and preserves location on explicit exit',async()=>{
  await renderEntry();expect(await screen.findByText('No nutritionists yet')).toBeOnTheScreen();
  expect(screen.getByText('Nicosia, Cyprus')).toBeOnTheScreen();
  expect(searchMarketplace).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({category:'nutritionists',city:'Nicosia'}),expect.anything());
  await userEvent.press(screen.getByRole('link',{name:'Explore other services'}));
  expect(screen).toHaveSearchParams({discovery:expect.stringContaining('"category":""')});
  expect(screen).toHaveSearchParams({discovery:expect.stringContaining('"city":"Nicosia"')});
 });
 it('keeps network errors distinct from an empty category and supports retry',async()=>{
  jest.mocked(searchMarketplace).mockRejectedValue(Error('offline'));await renderEntry();
  expect(await screen.findByText('We could not load businesses. Check your connection and try again.')).toBeOnTheScreen();
  expect(screen.queryByText('No nutritionists yet')).toBeNull();
  jest.mocked(searchMarketplace).mockResolvedValue({results:[],state:'no_businesses',nextCursor:null});
  await userEvent.press(screen.getByRole('button',{name:'Try again'}));expect(await screen.findByText('No nutritionists yet')).toBeOnTheScreen();
 });
 it('does not present a pending search as an empty category',async()=>{
  jest.mocked(searchMarketplace).mockImplementation(()=>new Promise(()=>{}));await renderEntry();
  expect(await screen.findByText('Loading businesses…')).toBeOnTheScreen();expect(screen.queryByText('No nutritionists yet')).toBeNull();
 });
 it('presents rate limiting distinctly without broadening the category',async()=>{
  jest.mocked(searchMarketplace).mockRejectedValue(Error('RATE_LIMITED'));await renderEntry();
  expect(await screen.findByText('Too many searches. Wait before trying again.')).toBeOnTheScreen();expect(screen.queryByText('No nutritionists yet')).toBeNull();
 });
 it('keeps no-slots distinct from absent businesses',async()=>{
  jest.mocked(searchMarketplace).mockResolvedValue({results:[],state:'no_slots',nextCursor:null});await renderEntry();
  expect(await screen.findByText('Businesses match, but no appointments are available for these filters.')).toBeOnTheScreen();expect(screen.queryByText('No nutritionists yet')).toBeNull();
 });
 it('blocks mismatched and malformed category discovery before searching',async()=>{
  await renderEntry('{"category":"hair"}');expect(await screen.findByText('This category link is unavailable. Explore services to choose a category.')).toBeOnTheScreen();expect(searchMarketplace).not.toHaveBeenCalled();
 });
});
