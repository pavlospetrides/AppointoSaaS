import {act,render,screen,userEvent,waitFor} from '@testing-library/react-native';
import {View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {getBusinessSetupPreferences} from '@rantelio/api-client';
import {defaultCardStyle} from '@rantelio/contracts';
import {fixtureBusiness} from '../../../tests/e2e/customer-booking-fixture';
import {clearBusinessCardCache} from './lib/business-card-cache';
import {BusinessCardScreen} from './features/business-card';
import {LogoFields} from './features/business-onboarding-logo';
const mockActor='10000000-0000-4000-8000-000000000003',otherActor='10000000-0000-4000-8000-000000000004',otherBusiness='30000000-0000-4000-8000-000000000098';
let mockBusiness=fixtureBusiness.id,mockUser=mockActor,mockTheme:'light'|'dark'='light';
const mockRpc=jest.fn();let mockCardProps:Record<string,unknown>={};
jest.mock('expo-router',()=>({useLocalSearchParams:()=>({businessId:mockBusiness}),useFocusEffect:(callback:()=>void)=>{const React=jest.requireActual('react');React.useEffect(callback,[callback]);},Redirect:()=>null}));
jest.mock('./lib/auth-client',()=>({authClient:{rpc:(...args:unknown[])=>mockRpc(...args),auth:{getUser:async()=>({data:{user:{id:mockUser,email_confirmed_at:'confirmed'}},error:null}),getSession:async()=>({data:{session:{user:{id:mockUser},access_token:'synthetic-test-token'}}})}}}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>({loading:false,access:{profile:{id:mockUser},memberships:[{businessId:'30000000-0000-4000-8000-000000000099',role:'owner'},{businessId:'30000000-0000-4000-8000-000000000098',role:'owner'}]}})}));
jest.mock('./lib/preview-context',()=>({usePreview:()=>({locale:'en',theme:mockTheme,colors:jest.requireActual('@rantelio/design-tokens').palettes[mockTheme]})}));
jest.mock('./components/ui',()=>{const RN=jest.requireActual('react-native');return {Page:({children}:{children:React.ReactNode})=><RN.View>{children}</RN.View>,Panel:({children}:{children:React.ReactNode})=><RN.View>{children}</RN.View>,Row:({children}:{children:React.ReactNode})=><RN.View>{children}</RN.View>,Label:({children}:{children:React.ReactNode})=><RN.Text>{children}</RN.Text>,Notice:({children}:{children:React.ReactNode})=><RN.Text>{children}</RN.Text>,Action:({title,onPress}:{title:string;onPress:()=>void})=><RN.Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}><RN.Text>{title}</RN.Text></RN.Pressable>};});
jest.mock('./components/business-card-dom',()=>({__esModule:true,default:function MockCardDOM(props:{identity:{name:string};onStage:(stage:string)=>Promise<void>}){mockCardProps=props;const {onStage}=props;const React=jest.requireActual('react');React.useEffect(()=>{void onStage('first-frame');},[onStage]);const {identity}=props;const RN=jest.requireActual('react-native');return <RN.Text>{identity.name}</RN.Text>;}}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),getBusinessSetupPreferences:jest.fn(),saveBusinessSetupPreferences:jest.fn()}));
jest.mock('expo-image-picker',()=>({launchImageLibraryAsync:jest.fn(),UIImagePickerPreferredAssetRepresentationMode:{Compatible:'compatible'}}));
function deferred<T>(){let resolve!:(value:T)=>void;const promise=new Promise<T>(done=>{resolve=done;});return {promise,resolve};}
beforeEach(()=>{jest.spyOn(console,'info').mockImplementation(()=>{});clearBusinessCardCache();jest.clearAllMocks();process.env.EXPO_PUBLIC_SITE_URL='https://rantelio.invalid';mockBusiness=fixtureBusiness.id;mockUser=mockActor;mockTheme='light';jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'solo',cardStyle:defaultCardStyle});});
afterEach(()=>jest.restoreAllMocks());
it('ignores a delayed card load from the previous business for the same owner',async()=>{
 const first=deferred<unknown>();mockRpc.mockImplementation((_name:string,input:{business:string})=>input.business===fixtureBusiness.id?first.promise:Promise.resolve({data:{...fixtureBusiness,id:otherBusiness,name:'Current business B',status:'draft'},error:null}));
 const view=await render(<BusinessCardScreen/>);mockBusiness=otherBusiness;await view.rerender(<BusinessCardScreen/>);await screen.findByText('Current business B');
 await act(async()=>first.resolve({data:{...fixtureBusiness,name:'Previous business A',status:'draft'},error:null}));expect(screen.getByText('Current business B')).toBeTruthy();expect(screen.queryByText('Previous business A')).toBeNull();
});
it('does not upload a previous actor image when the operating-system picker resolves after unmount',async()=>{
 const picker=deferred<ImagePicker.ImagePickerResult>();jest.mocked(ImagePicker.launchImageLibraryAsync).mockReturnValue(picker.promise);const request=jest.spyOn(globalThis,'fetch').mockResolvedValue(new Response('{}',{status:503}));
 const view=await render(<View><LogoFields business={{...fixtureBusiness,status:'draft'}} locale="en" actor={mockActor} refresh={async()=>{}}/></View>);await userEvent.setup().press(screen.getByRole('button',{name:'Choose photo'}));expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);await view.unmount();mockUser=otherActor;
 await act(async()=>picker.resolve({canceled:false,assets:[{uri:'file:///fictional-logo.png',width:1,height:1,mimeType:'image/png',fileSize:32}]}));expect(request).not.toHaveBeenCalled();request.mockRestore();
});

it('renders authorized metadata and saved colors without waiting for the optional logo request',async()=>{
 const logo=deferred<Response>();const request=jest.spyOn(globalThis,'fetch').mockReturnValue(logo.promise);
 mockRpc.mockResolvedValue({data:{...fixtureBusiness,status:'draft',media:[{id:'70000000-0000-4000-8000-000000000001',kind:'logo'}]},error:null});
 const view=await render(<BusinessCardScreen/>);await waitFor(()=>expect(request).toHaveBeenCalled());
 expect(screen.getByText(fixtureBusiness.name)).toBeTruthy();
 await act(async()=>logo.resolve(new Response(null,{status:503})));expect(screen.getByText(fixtureBusiness.name)).toBeTruthy();await view.unmount();request.mockRestore();
});
it('reopens the same authorized card from memory while authoritative refresh is pending',async()=>{
 mockRpc.mockResolvedValue({data:{...fixtureBusiness,status:'draft'},error:null});let view=await render(<BusinessCardScreen/>);await screen.findByText(fixtureBusiness.name);await view.unmount();
 const refresh=deferred<unknown>();mockRpc.mockReturnValue(refresh.promise);view=await render(<BusinessCardScreen/>);expect(screen.getByText(fixtureBusiness.name)).toBeTruthy();
 await act(async()=>refresh.resolve({data:{...fixtureBusiness,status:'draft',name:'Updated authoritative name'},error:null}));await screen.findByText('Updated authoritative name');expect(screen.queryByText(fixtureBusiness.name)).toBeNull();await view.unmount();
});

it('passes explicit app-theme tokens without changing saved card colors or reloading metadata',async()=>{
 const custom={background:'#f2f5ff',text:'#182132',pattern:'#e96344',strap:'#1b5b4b'};jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'solo',cardStyle:custom});mockRpc.mockResolvedValue({data:{...fixtureBusiness,status:'draft'},error:null});
 const view=await render(<BusinessCardScreen/>);await screen.findByText(fixtureBusiness.name);const calls=mockRpc.mock.calls.length;expect(mockCardProps.style).toEqual(custom);
 mockTheme='dark';await view.rerender(<BusinessCardScreen/>);expect(mockCardProps.appTheme).toMatchObject({mode:'dark',colors:{background:'#171d1b',text:'#f5f4ec'}});expect(mockCardProps.dom).toMatchObject({scrollEnabled:false,style:{backgroundColor:'#171d1b'},containerStyle:{backgroundColor:'#171d1b'}});expect(mockCardProps.style).toEqual(custom);expect(mockRpc).toHaveBeenCalledTimes(calls);
});

it('does not show the previous account card while the next account authorization RPC is pending',async()=>{
 mockRpc.mockResolvedValue({data:{...fixtureBusiness,status:'draft'},error:null});const view=await render(<BusinessCardScreen/>);await screen.findByText(fixtureBusiness.name);
 mockUser=otherActor;const next=deferred<unknown>();mockRpc.mockReturnValue(next.promise);await view.rerender(<BusinessCardScreen/>);expect(screen.queryByText(fixtureBusiness.name)).toBeNull();
 await act(async()=>next.resolve({data:null,error:{code:'42501'}}));await screen.findByText('Your card is temporarily unavailable.');
});