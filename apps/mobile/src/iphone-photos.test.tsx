import {act,fireEvent,render,screen,userEvent,waitFor} from '@testing-library/react-native';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import {prepareBusinessPhoto} from './features/prepare-business-photo';
import {PhotoFields} from './features/business-onboarding-photo';
import {PreviewProvider} from './lib/preview-context';
import {fixtureBusiness} from '../../../tests/e2e/customer-booking-fixture';
const mockSave=jest.fn(),mockResize=jest.fn(),mockRelease=jest.fn(),mockRender=jest.fn(),mockCrop=jest.fn();
jest.mock('expo-image-manipulator',()=>({SaveFormat:{JPEG:'jpeg',PNG:'png'},ImageManipulator:{manipulate:jest.fn(()=>({crop:mockCrop,resize:mockResize,renderAsync:mockRender,release:mockRelease}))}}));
jest.mock('expo-image-picker',()=>({launchImageLibraryAsync:jest.fn(),UIImagePickerPreferredAssetRepresentationMode:{Compatible:'compatible'}}));
const mockActor='10000000-0000-4000-8000-000000000003',media='90000000-0000-4000-8000-000000000099',staff='60000000-0000-4000-8000-000000000099';
const mockUser=jest.fn();
jest.mock('./lib/auth-client',()=>({authClient:{auth:{getUser:()=>mockUser(),getSession:async()=>({data:{session:{user:{id:mockActor},access_token:'fixture-token'}}})}}}));
const asset:ImagePicker.ImagePickerAsset={uri:'file:///source.heic',width:4032,height:3024,mimeType:'image/heic',fileName:'phone.heic',fileSize:8000000};
const originalFetch=global.fetch,originalOrigin=process.env.EXPO_PUBLIC_SITE_URL;
beforeEach(()=>{jest.clearAllMocks();process.env.EXPO_PUBLIC_SITE_URL='https://approved.example.test';mockSave.mockReset().mockResolvedValue({uri:'file:///converted.jpg',base64:'YWJjZA=='});mockRender.mockResolvedValue({width:1600,height:1200,saveAsync:mockSave,release:mockRelease});mockUser.mockResolvedValue({data:{user:{id:mockActor}},error:null});jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({canceled:false,assets:[asset]});global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>({id:media})});});
afterEach(()=>{global.fetch=originalFetch;if(originalOrigin===undefined)delete process.env.EXPO_PUBLIC_SITE_URL;else process.env.EXPO_PUBLIC_SITE_URL=originalOrigin;});
it('decodes an oversized iPhone HEIC into resized compressed JPEG with matching MIME and extension',async()=>{
 const result=await prepareBusinessPhoto(asset);expect(result).toMatchObject({mimeType:'image/jpeg',fileName:'photo.jpg',fileSize:4});expect(mockResize).toHaveBeenCalledWith({width:1600});expect(mockSave).toHaveBeenCalledWith({format:SaveFormat.JPEG,compress:.8,base64:true});expect(ImageManipulator.manipulate).toHaveBeenCalledWith(asset.uri,{maxWidth:1600,maxHeight:1600});
});
it('preserves PNG output and rejects unsupported, unsafe-size and undecodable sources',async()=>{
 expect((await prepareBusinessPhoto({...asset,mimeType:'image/png'})).mimeType).toBe('image/png');
 await expect(prepareBusinessPhoto({...asset,mimeType:'image/svg+xml'})).rejects.toThrow('INVALID_IMAGE');
 await expect(prepareBusinessPhoto({...asset,fileSize:41*1024*1024})).rejects.toThrow('TOO_LARGE');
 mockRender.mockRejectedValueOnce(Error('native decode'));await expect(prepareBusinessPhoto(asset)).rejects.toThrow('CONVERSION');
});
it('shrinks again when the encoded output exceeds the server limit',async()=>{mockSave.mockResolvedValueOnce({uri:'large.png',base64:'a'.repeat(7*1024*1024)});await prepareBusinessPhoto(asset);expect(mockResize).toHaveBeenNthCalledWith(2,{width:1024});});
async function show(professional=false,refresh=jest.fn().mockResolvedValue({business:{...fixtureBusiness,media:[{id:media,kind:professional?'professional':'logo',...(professional?{staffId:staff}:{})}]}})){
 await render(<PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} locale="en" refresh={refresh} professional={professional?{id:staff,name:'Maria'}:undefined}/></PreviewProvider>);return refresh;
}
it('diagnoses a missing origin separately, preserves preview and allows optional discard',async()=>{
 process.env.EXPO_PUBLIC_SITE_URL='';await show();expect(screen.getByText(/approved reachable HTTPS API origin/)).toBeTruthy();const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Choose photo'}));await screen.findByText('Selected photo · not saved');await user.press(screen.getByRole('button',{name:'Upload photo'}));expect(global.fetch).not.toHaveBeenCalled();await user.press(screen.getByRole('button',{name:'Discard photo / skip'}));expect(screen.queryByText('Selected photo · not saved')).toBeNull();
});
it('uploads a professional independently and confirms authoritative attachment before clearing selection',async()=>{
 const refresh=await show(true),user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Choose photo'}));await screen.findByText('Selected photo · not saved');await user.press(screen.getByRole('button',{name:'Upload photo'}));await screen.findByText('No photo');expect(refresh).toHaveBeenCalledTimes(1);const call=jest.mocked(global.fetch).mock.calls[0]!;expect((call[1]?.body as FormData).get('staffId')).toBe(staff);expect((call[1]?.body as FormData).get('kind')).toBe('professional');
});
it('retains failed uploads for retry and never announces an unconfirmed successful response',async()=>{
 await show(false,jest.fn().mockResolvedValue({business:{...fixtureBusiness,media:[]}}));const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Choose photo'}));await screen.findByText('Selected photo · not saved');await user.press(screen.getByRole('button',{name:'Upload photo'}));await screen.findByText(/Server did not confirm/);expect(screen.getByText('Selected photo · not saved')).toBeTruthy();expect(screen.getByRole('button',{name:'Retry upload'})).toBeTruthy();
});
it('rejects a changed owner session before sending a photo',async()=>{mockUser.mockResolvedValue({data:{user:{id:staff}},error:null});await show();await fireEvent.press(screen.getByRole('button',{name:'Choose photo'}));await screen.findByText('Selected photo · not saved');await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Upload photo'})));await screen.findByText(/Owner session could not be verified/);expect(global.fetch).not.toHaveBeenCalled();});

it('crops cover pixels using decoded dimensions and requests the native crop editor',async()=>{
 await render(<PreviewProvider><PhotoFields mediaKind="cover" actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} locale="en" refresh={async()=>({business:{...fixtureBusiness,media:[{id:media,kind:'cover'}]}})}/></PreviewProvider>);
 const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Choose photo'}));await screen.findByText(/Selected photo/);
 expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({allowsEditing:true,aspect:[16,9]}));expect(mockCrop).toHaveBeenCalledWith({originX:0,originY:150,width:1600,height:900});await user.press(screen.getByRole('button',{name:'Upload photo'}));expect((jest.mocked(global.fetch).mock.calls[0]![1]?.body as FormData).get('kind')).toBe('cover');
});
it('shows a single missing-origin error after an upload attempt',async()=>{
 process.env.EXPO_PUBLIC_SITE_URL='';await show();const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Choose photo'}));await screen.findByText(/Selected photo/);await user.press(screen.getByRole('button',{name:'Upload photo'}));expect(screen.getAllByText(/approved reachable HTTPS API origin/)).toHaveLength(1);
});

it.each(['image/heif','image/jpeg','image/webp'])('decodes and compresses %s as JPEG',async mimeType=>{
 expect(await prepareBusinessPhoto({...asset,mimeType})).toMatchObject({mimeType:'image/jpeg',fileName:'photo.jpg'});expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({format:SaveFormat.JPEG,compress:.8}));
});
it('removes a saved cover and verifies its absence in authoritative media',async()=>{
 const refresh=jest.fn().mockResolvedValue({business:{...fixtureBusiness,media:[]}});await render(<PreviewProvider><PhotoFields mediaKind="cover" actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[{id:media,kind:'cover'}]}} locale="en" refresh={refresh}/></PreviewProvider>);await userEvent.setup().press(screen.getByRole('button',{name:'Remove photo'}));await waitFor(()=>expect(refresh).toHaveBeenCalled());expect(jest.mocked(global.fetch).mock.calls[0]![1]?.method).toBe('DELETE');
});

it('keeps failed optional auto-upload recoverable and resolves successfully after skipping it',async()=>{
 const saveRef={current:async(_id:string)=>true};global.fetch=jest.fn().mockRejectedValue(Error('offline'));
 await render(<PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} professional={{id:staff,name:'Fixture professional'}} saveRef={saveRef} locale="en" refresh={async()=>null}/></PreviewProvider>);
 const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Choose photo'}));await screen.findByText(/Selected photo/);let saved=true;await act(async()=>{saved=await saveRef.current(staff);});expect(saved).toBe(false);await user.press(screen.getByRole('button',{name:'Discard photo / skip'}));expect(await saveRef.current(staff)).toBe(true);
});
