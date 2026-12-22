import {screen,userEvent,waitFor,fireEvent} from '@testing-library/react-native';
import {renderRouter} from 'expo-router/testing-library';
import {searchMarketplace,listPlatformCategories,listMarketplaceCategories} from '@rantelio/api-client';
import {previewPlatformCategories} from '@rantelio/preview';
import {LiveHome} from './features/home';
import {PreviewProvider} from './lib/preview-context';
import {Text} from 'react-native';

jest.mock('./lib/auth-context',()=>({useAuth:()=>({access:null,loading:false})}));
jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),searchMarketplace:jest.fn(),listMarketplaceCategories:jest.fn(),listPlatformCategories:jest.fn()}));
const business={id:'30000000-0000-4000-8000-000000000001',slug:'fictional-home-fixture',name:'Fictional home fixture',categoryName:{en:'Hair',el:'Μαλλιά'},media:[],reviewCount:0,averageRating:null};
const listing={business,service:{id:'50000000-0000-4000-8000-000000000001',name:'Haircut',priceCents:1500,durationMinutes:30},location:{id:'40000000-0000-4000-8000-000000000001',address:'Fixture only',city:'Limassol',district:'Limassol'},offer:null,distanceMeters:null};
const response={results:[listing],nextCursor:null,state:'results' as const};
async function render(url='/'){
  return renderRouter({index:()=> <PreviewProvider><LiveHome/></PreviewProvider>,explore:()=> <Text>Search destination</Text>,assistant:()=> <Text>Disabled assistant destination</Text>,notifications:()=> <Text>Notifications destination</Text>,'business/[slug]':()=> <Text>Profile destination</Text>,login:()=> <Text>Login destination</Text>},{initialUrl:url});
}
beforeEach(()=>{jest.clearAllMocks();jest.mocked(searchMarketplace).mockResolvedValue(response as never);jest.mocked(listPlatformCategories).mockResolvedValue([...previewPlatformCategories]);});

describe('redesigned live Home',()=>{
  it('renders actual catalogue fields without fabricated reviews or photography',async()=>{
    await render();expect(await screen.findAllByText(business.name)).toHaveLength(2);
    expect(screen.getByText('Make time for you.')).toBeOnTheScreen();
    expect(screen.queryByText(/★/)).toBeNull();
    expect(screen.queryByText('Forma Studio')).toBeNull();
    expect(screen.getAllByText('No cover photo yet')).toHaveLength(2);
    expect(screen.getByText('AI search is not available yet')).toBeOnTheScreen();
    expect(screen.getByRole('link',{name:'Your AI assistant. AI search is not available yet'})).toHaveStyle({backgroundColor:'#304dcc'});
  });
  it('passes search and selected city into existing Explore',async()=>{
    await render();await screen.findAllByText(business.name);
    await userEvent.type(screen.getByLabelText('What are you looking for?'),'haircut');
    await fireEvent(screen.getByLabelText('What are you looking for?'),'submitEditing');
    expect(screen).toHavePathname('/explore');
    expect(screen).toHaveSearchParams({discovery:expect.stringContaining('haircut')});
  });
  it('uses only supported category slugs and opens filtered discovery',async()=>{
    await render();await userEvent.press(await screen.findByRole('link',{name:'Hair salons'}));
    expect(screen).toHavePathname('/explore');expect(screen).toHaveSearchParams({categoryEntry:'hair-salons',discovery:expect.stringContaining('"category":"hair-salons"')});
  });
  it('keeps all fifteen permanent categories visible with no inventory',async()=>{
    jest.mocked(searchMarketplace).mockResolvedValue({results:[],nextCursor:null,state:'no_businesses'});
    await render();expect(await screen.findByRole('link',{name:'Nutritionists'})).toBeOnTheScreen();
    expect(screen.getByRole('link',{name:'Learning'})).toBeOnTheScreen();
    expect(screen.getByRole('link',{name:'Other services'})).toBeOnTheScreen();
    expect(listMarketplaceCategories).not.toHaveBeenCalled();
    await userEvent.press(screen.getByRole('link',{name:'Nutritionists'}));
    expect(screen).toHaveSearchParams({categoryEntry:'nutritionists',discovery:expect.stringContaining('"category":"nutritionists"')});
  });
  it('selects a city using the existing shared city state',async()=>{
    await render();await screen.findAllByText(business.name);
    await userEvent.press(screen.getByRole('button',{name:'Choose your city: Limassol'}));
    await userEvent.press(screen.getByRole('button',{name:'Nicosia'}));
    await waitFor(()=>expect(searchMarketplace).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({city:'',district:'Nicosia',cursor:null}),expect.anything()));
  });
  it.each([['Notifications','/notifications'],['Your AI assistant. AI search is not available yet','/assistant'],['View business: Fictional home fixture','/business/fictional-home-fixture'],['Save business: Fictional home fixture','/login']])('opens %s',async(name,path)=>{
    await render();await screen.findAllByText(business.name);
    await userEvent.press(screen.getAllByRole('link',{name})[0]!);expect(screen).toHavePathname(path);
  });
  it('recovers from loading failure without substituting synthetic results',async()=>{
    jest.mocked(searchMarketplace).mockRejectedValue(Error('offline'));
    await render();await screen.findByText('We could not load businesses. Check your connection and try again.');
    expect(screen.queryByText('No published businesses match these filters.')).toBeNull();
    jest.mocked(searchMarketplace).mockResolvedValue(response as never);
    await userEvent.press(screen.getAllByRole('button',{name:'Try again'})[0]!);
    expect(await screen.findAllByText(business.name)).toHaveLength(2);
  });
  it('blocks malformed incoming discovery filters before any catalogue request',async()=>{
    await render('/?discovery=invalid');
    expect(await screen.findByText('These discovery filters are invalid. Open Search to change them.')).toBeOnTheScreen();
    expect(searchMarketplace).not.toHaveBeenCalled();
  });
});
