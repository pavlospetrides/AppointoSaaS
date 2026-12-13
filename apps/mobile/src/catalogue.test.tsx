import { screen,userEvent,waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactElement } from 'react';
import { LiveCatalogue,LiveBusiness } from './features/catalogue';
import { PreviewProvider } from './lib/preview-context';
import { searchMarketplace,getPublicBusiness,listMarketplaceCategories } from '@rantelio/api-client';

jest.mock('./lib/auth-context',()=>({useAuth:()=>({access:null,loading:false,refresh:jest.fn()})}));
jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),searchMarketplace:jest.fn(),getPublicBusiness:jest.fn(),listMarketplaceCategories:jest.fn(),publicReviews:jest.fn().mockResolvedValue({average:null,count:0,reviews:[],nextOffset:null}),getMarketplaceProfile:jest.fn().mockResolvedValue(null),searchAvailableAppointments:jest.fn().mockResolvedValue({offers:[],nextCursor:null})}));
const listing={reviewCount:0,averageRating:null,id:'30000000-0000-4000-8000-000000000001',slug:'fictional-live',name:'Fictional hosted studio',description:'An explicitly fictional demonstration listing.',categoryId:'20000000-0000-4000-8000-000000000001',categorySlug:'hair',categoryName:{en:'Hair',el:'Μαλλιά'},status:'published' as const,verificationState:'unverified' as const,publicContact:{phone:'+357 22000000',email:'',website:''},location:{id:'40000000-0000-4000-8000-000000000001',address:'Fictional Street 1',city:'Limassol',district:'Limassol',latitude:null,longitude:null,timezone:'Europe/Nicosia' as const},media:[],services:[],staff:[]};
const result={business:listing,service:{id:'50000000-0000-4000-8000-000000000001',name:'Fictional haircut',priceCents:1500,durationMinutes:30},location:{id:listing.location.id,address:listing.location.address,city:listing.location.city,district:listing.location.district},offer:null,distanceMeters:null};
beforeEach(()=>{jest.clearAllMocks();jest.mocked(listMarketplaceCategories).mockResolvedValue([]);});
async function render(element:ReactElement){return renderRouter({index:()=>element},{initialUrl:'/'});}
describe('hosted customer catalogue',()=>{
  it('shows loading, failure and retry without substituting preview providers',async()=>{
    jest.mocked(searchMarketplace).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({results:[result],nextCursor:null,state:'results'});
    await render(<PreviewProvider><LiveCatalogue /></PreviewProvider>);
    expect(await screen.findByText('We could not load businesses. Check your connection and try again.')).toBeOnTheScreen();
    expect(screen.queryByText('Forma Studio')).toBeNull();
    await userEvent.press(screen.getByRole('button',{name:'Try again'}));
    expect(await screen.findByText(listing.name)).toBeOnTheScreen();
    expect(screen.queryByText('From')).toBeNull();
  });
  it('renders resolved empty state and submits bounded search/city filters',async()=>{
    jest.mocked(searchMarketplace).mockResolvedValue({results:[],nextCursor:null,state:'no_businesses'});
    await render(<PreviewProvider><LiveCatalogue /></PreviewProvider>);
    expect(await screen.findByText('No published businesses match these filters.')).toBeOnTheScreen();
    await userEvent.type(screen.getByPlaceholderText('Service or business'),'Fictional');
    await userEvent.type(screen.getByLabelText('City'),'Limassol');
    await userEvent.press(screen.getByRole('button',{name:'Search'}));
    await waitFor(()=>expect(searchMarketplace).toHaveBeenLastCalledWith(expect.anything(),expect.objectContaining({search:'Fictional',city:'Limassol',limit:24,cursor:null}),expect.anything()));
  });
  it('renders an actual public profile without fake bookings or verification',async()=>{
    jest.mocked(getPublicBusiness).mockResolvedValue(listing);
    await render(<PreviewProvider><LiveBusiness slug={listing.slug} /></PreviewProvider>);
    expect(await screen.findByText(listing.name)).toBeOnTheScreen();
    expect(screen.queryByRole('link',{name:'Book appointment'})).toBeNull();
    expect(screen.getByText('Not verified')).toBeOnTheScreen();
    expect(screen.queryByText('Choose a service')).toBeNull();
    expect(screen.queryByText('No reviews in this preview')).toBeNull();
  });
  it('does not turn a missing published profile into a synthetic listing',async()=>{
    jest.mocked(getPublicBusiness).mockResolvedValue(null);
    await render(<PreviewProvider><LiveBusiness slug="forma" /></PreviewProvider>);
    expect(await screen.findByText('This published business could not be found.')).toBeOnTheScreen();
    expect(screen.queryByText('Forma Studio')).toBeNull();
  });
  it('displays real service cents, duration and eligible staff with a live booking entry',async()=>{
    jest.mocked(getPublicBusiness).mockResolvedValue({...listing,services:[{id:'50000000-0000-4000-8000-000000000001',name:'Fictional actual service',description:'Actual contract inventory',categoryId:listing.categoryId,priceCents:1999,durationMinutes:45,locationIds:[listing.location.id],staffIds:['60000000-0000-4000-8000-000000000001']}],staff:[{id:'60000000-0000-4000-8000-000000000001',name:'Fictional eligible provider',locationIds:[listing.location.id],serviceIds:['50000000-0000-4000-8000-000000000001']}]});
    await render(<PreviewProvider><LiveBusiness slug={listing.slug}/></PreviewProvider>);
    expect(await screen.findByText('Fictional actual service')).toBeOnTheScreen();
    expect(screen.getByText('Fictional eligible provider')).toBeOnTheScreen();
    expect(screen.getAllByText(/19\.99/)).not.toHaveLength(0);
    expect(screen.getByText('45 min')).toBeOnTheScreen();
    expect(screen.getByRole('link',{name:'Book appointment'})).toBeOnTheScreen();
  });
});
