import {act,fireEvent,render,screen,userEvent,waitFor} from '@testing-library/react-native';
import {File as NativeFile} from 'expo-file-system';
import type {UploadOptions} from 'expo-file-system';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import {prepareBusinessPhoto} from './features/prepare-business-photo';
import {PhotoFields} from './features/business-onboarding-photo';
import {LogoFields} from './features/business-onboarding-logo';
import {AppState,Linking} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {subscribeNotifications} from '@rantelio/api-client/feedback';
import {PreviewProvider} from './lib/preview-context';
import {fixtureBusiness} from '../../../tests/e2e/customer-booking-fixture';
const mockSave=jest.fn(),mockResize=jest.fn(),mockRelease=jest.fn(),mockRender=jest.fn(),mockCrop=jest.fn();
jest.mock('expo-image-manipulator',()=>({SaveFormat:{JPEG:'jpeg',PNG:'png'},ImageManipulator:{manipulate:jest.fn(()=>({crop:mockCrop,resize:mockResize,renderAsync:mockRender,release:mockRelease}))}}));
jest.mock('expo-image-picker',()=>({launchImageLibraryAsync:jest.fn(),UIImagePickerPreferredAssetRepresentationMode:{Compatible:'compatible'}}));
const mockNativeUpload=jest.fn();
jest.mock('expo-file-system',()=>({UploadType:{MULTIPART:1},File:jest.fn(()=>Object.assign(new Blob([new Uint8Array([1,2,3])],{type:'image/jpeg'}),{upload:(url:string,options:UploadOptions)=>mockNativeUpload(url,options)}))}));
const mockJournal=new Map<string,string>();
const photoJournal=()=>[...mockJournal.entries()].filter(([key])=>key.startsWith('rantelio.photo.v1.')).map(([,value])=>value);
jest.mock('expo-secure-store',()=>({AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY:'device',getItemAsync:jest.fn(async(key:string)=>mockJournal.get(key)??null),setItemAsync:jest.fn(async(key:string,value:string)=>{mockJournal.set(key,value);}),deleteItemAsync:jest.fn(async(key:string)=>{mockJournal.delete(key);})}));
const mockUUID=jest.fn();
jest.mock('expo-crypto',()=>({randomUUID:()=>mockUUID()}));
const mockActor='10000000-0000-4000-8000-000000000003',media='90000000-0000-4000-8000-000000000099',staff='60000000-0000-4000-8000-000000000099';
const mockUser=jest.fn();
jest.mock('./lib/auth-client',()=>({authClient:{auth:{getUser:()=>mockUser(),getSession:async()=>({data:{session:{user:{id:mockActor},access_token:'fixture-token'}}})}}}));
const asset:ImagePicker.ImagePickerAsset={uri:'file:///source.heic',width:4032,height:3024,mimeType:'image/heic',fileName:'phone.heic',fileSize:8000000};
const originalFetch=global.fetch,originalOrigin=process.env.EXPO_PUBLIC_SITE_URL;
beforeEach(()=>{mockJournal.clear();jest.clearAllMocks();mockUUID.mockReturnValue(media);process.env.EXPO_PUBLIC_SITE_URL='https://approved.example.test';mockSave.mockReset().mockResolvedValue({uri:'file:///converted.jpg',base64:'YWJjZA=='});mockRender.mockResolvedValue({width:1600,height:1200,saveAsync:mockSave,release:mockRelease});mockUser.mockResolvedValue({data:{user:{id:mockActor}},error:null});jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({canceled:false,assets:[asset]});global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>({id:media})});});
beforeEach(()=>{mockNativeUpload.mockReset().mockImplementation(async(url:string,options:UploadOptions)=>{const body=new FormData();for(const [key,value]of Object.entries(options.parameters??{}))body.append(key,value);body.append('file',new Blob([new Uint8Array([1,2,3])],{type:options.mimeType}),options.mimeType==='image/png'?'photo.png':'photo.jpg');const response=await fetch(url,{method:'POST',headers:options.headers,body,signal:options.signal});const status=response.status??(response.ok?201:503);return {status,headers:response.headers?Object.fromEntries(response.headers.entries()):{},body:status===401||status===403?'':JSON.stringify(await response.json())};});});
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
 const refresh=await show(true),user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Choose photo'}));await screen.findByText('Selected photo · not saved');await user.press(screen.getByRole('button',{name:'Upload photo'}));await screen.findByText('No photo');expect(refresh).toHaveBeenCalledTimes(1);const call=jest.mocked(global.fetch).mock.calls[0]!;expect(NativeFile).toHaveBeenCalledWith('file:///converted.jpg');expect((call[1]?.body as FormData).get('file')).toBeInstanceOf(Blob);expect((call[1]?.body as FormData).get('staffId')).toBe(staff);expect((call[1]?.body as FormData).get('kind')).toBe('professional');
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
 const refresh=jest.fn().mockResolvedValueOnce({business:{...fixtureBusiness,media:[{id:media,kind:'cover'}]}}).mockResolvedValue({business:{...fixtureBusiness,media:[]}});await render(<PreviewProvider><PhotoFields mediaKind="cover" actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[{id:media,kind:'cover'}]}} locale="en" refresh={refresh}/></PreviewProvider>);await userEvent.setup().press(screen.getByRole('button',{name:'Remove photo'}));await waitFor(()=>expect(refresh).toHaveBeenCalledTimes(2));expect(jest.mocked(global.fetch).mock.calls[0]![1]?.method).toBe('DELETE');
});

it('keeps failed optional auto-upload recoverable and resolves successfully after skipping it',async()=>{
 const saveRef={current:async(_id:string)=>{void _id;return true;}};global.fetch=jest.fn().mockRejectedValue(Error('offline'));
 await render(<PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} professional={{id:staff,name:'Fixture professional'}} saveRef={saveRef} locale="en" refresh={async()=>null}/></PreviewProvider>);
 const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Choose photo'}));await screen.findByText(/Selected photo/);let saved=true;await act(async()=>{saved=await saveRef.current(staff);});expect(saved).toBe(false);await user.press(screen.getByRole('button',{name:'Discard photo / skip'}));expect(await saveRef.current(staff)).toBe(true);
});

async function pickedPhoto(refresh?:jest.Mock){await show(false,refresh);await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Choose photo'})));await screen.findByText('Selected photo \u00b7 not saved');}
async function startPhoto(){await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Upload photo'})));}
it('cleans up a native conversion failure and preserves the previous selection',async()=>{
 await pickedPhoto();mockRender.mockRejectedValueOnce(Error('native decoder failed'));await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Choose photo'})));await screen.findByText(/Photo decoding or conversion failed/);expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();
});
it('bounds session verification without sending an upload',async()=>{
 await pickedPhoto();mockUser.mockImplementationOnce(()=>new Promise(()=>{}));jest.useFakeTimers();try{await startPhoto();expect(screen.getByLabelText('Photo operation in progress')).toBeTruthy();await act(async()=>{await jest.advanceTimersByTimeAsync(10001);});expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();expect(screen.getByText(/Photo operation timed out/)).toBeTruthy();expect(global.fetch).not.toHaveBeenCalled();expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();}finally{jest.useRealTimers();}
});
it('bounds native image processing even when the native promise ignores cancellation',async()=>{
 await pickedPhoto();mockRender.mockImplementationOnce(()=>new Promise(()=>{}));jest.useFakeTimers();try{await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Choose photo'})));await act(async()=>{await jest.advanceTimersByTimeAsync(30001);});expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();expect(screen.getByText(/Photo operation timed out/)).toBeTruthy();expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();}finally{jest.useRealTimers();}
});
it('bounds an ignored HTTP abort and reconciles a committed result without posting twice',async()=>{
 const refresh=jest.fn().mockResolvedValue({business:{...fixtureBusiness,media:[{id:media,kind:'logo'}]}});await pickedPhoto(refresh);global.fetch=jest.fn(()=>new Promise(()=>{}));jest.useFakeTimers();try{await startPhoto();expect(global.fetch).toHaveBeenCalledTimes(1);await act(async()=>{await jest.advanceTimersByTimeAsync(30001);});expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Retry upload'})));expect(screen.getByText('No photo')).toBeTruthy();expect(global.fetch).toHaveBeenCalledTimes(1);expect(photoJournal()).toHaveLength(0);}finally{jest.useRealTimers();}
});
it('keeps the HTTP deadline active while the response body stalls',async()=>{
 await pickedPhoto();global.fetch=jest.fn().mockResolvedValue({ok:true,json:()=>new Promise(()=>{})});jest.useFakeTimers();try{await startPhoto();await act(async()=>{await jest.advanceTimersByTimeAsync(30001);});expect(screen.getByText(/Photo operation timed out/)).toBeTruthy();expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();}finally{jest.useRealTimers();}
});
it('ends permanent 403 immediately without reading a stalled body or retrying',async()=>{
 await pickedPhoto();const json=jest.fn(()=>new Promise(()=>{}));global.fetch=jest.fn().mockResolvedValue({ok:false,status:403,headers:new Headers({'X-Media-Stage':'origin'}),json});
 await startPhoto();await screen.findByText(/Owner session could not be verified/);
 expect(json).not.toHaveBeenCalled();expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();
 jest.useFakeTimers();try{await act(async()=>{await jest.advanceTimersByTimeAsync(120000);});expect(global.fetch).toHaveBeenCalledTimes(1);}finally{jest.useRealTimers();}
 expect(mockNativeUpload).toHaveBeenCalledTimes(1);expect(mockNativeUpload.mock.calls[0]![1].sessionType).toBe('foreground');
});
it('uses native disk multipart with stable identity, exact MIME, bounded signal and progress',async()=>{
 await pickedPhoto();mockNativeUpload.mockImplementationOnce(async(_url:string,options:UploadOptions)=>{options.onProgress?.({bytesSent:50,totalBytes:100});return {status:201,headers:{'X-Media-Stage':'complete'},body:JSON.stringify({id:media})};});await startPhoto();await screen.findByText('No photo');
 expect(global.fetch).not.toHaveBeenCalled();expect(mockNativeUpload).toHaveBeenCalledWith('https://approved.example.test/api/business-media',expect.objectContaining({uploadType:1,fieldName:'file',mimeType:'image/jpeg',sessionType:'foreground',parameters:expect.objectContaining({businessId:fixtureBusiness.id,mediaId:media,expectedActorId:mockActor}),headers:expect.objectContaining({authorization:'Bearer fixture-token'}),signal:expect.any(AbortSignal)}));
});
it('cancels a pending upload, ignores its late completion and retains its durable identity',async()=>{
 let finish!:(value:Response|PromiseLike<Response>)=>void;await pickedPhoto();global.fetch=jest.fn(()=>new Promise(resolve=>{finish=resolve;})) as typeof fetch;await startPhoto();await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Cancel photo operation'})));await screen.findByText(/Photo operation cancelled/);expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();const identity=JSON.parse(photoJournal()[0]!).id;expect(identity).toBe(media);await act(async()=>finish({ok:true,json:async()=>({id:media})} as Response));expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();expect(JSON.parse(photoJournal()[0]!).id).toBe(identity);
});
it('reuses one ID after a lost response and restores it after remount',async()=>{
 const refresh=jest.fn().mockResolvedValue({business:{...fixtureBusiness,media:[]}});const view=await render(<PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} locale="en" refresh={refresh}/></PreviewProvider>);await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Choose photo'})));await screen.findByText('Selected photo \u00b7 not saved');global.fetch=jest.fn().mockRejectedValue(Error('connection lost'));await startPhoto();await screen.findByRole('button',{name:'Retry upload'});const first=(jest.mocked(global.fetch).mock.calls[0]![1]?.body as FormData).get('mediaId');await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Retry upload'})));await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(2));expect((jest.mocked(global.fetch).mock.calls[1]![1]?.body as FormData).get('mediaId')).toBe(first);await view.unmount();refresh.mockResolvedValue({business:{...fixtureBusiness,media:[{id:first,kind:'logo'}]}});await show(false,refresh);await screen.findByText('Selected photo \u00b7 not saved');await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Retry upload'})));await screen.findByText('No photo');expect(global.fetch).toHaveBeenCalledTimes(2);
});
it('times out authoritative readback and prevents a late result from clearing the selection',async()=>{
 let complete!:(value:unknown)=>void;await pickedPhoto(jest.fn(()=>new Promise(resolve=>{complete=resolve;})));jest.useFakeTimers();try{await startPhoto();await act(async()=>{await jest.advanceTimersByTimeAsync(12001);});expect(screen.getByText(/Photo operation timed out/)).toBeTruthy();expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();await act(async()=>complete({business:{...fixtureBusiness,media:[{id:media,kind:'logo'}]}}));expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();}finally{jest.useRealTimers();}
});

it.each(['logo','cover','professional','onboarding'] as const)('opens %s picker without waiting on unresolved upload recovery',async entry=>{
 const kind=entry==='onboarding'?'logo':entry,key=`rantelio.photo.v1.${mockActor}.${fixtureBusiness.id}.${kind}.${entry==='professional'?staff:'none'}`;
 mockJournal.set(key,JSON.stringify({id:media,asset:{uri:'file:///old-pending.jpg',mimeType:'image/jpeg',fileName:'photo.jpg',fileSize:4}}));
 const refresh=jest.fn(()=>new Promise(()=>{}));
 await render(<PreviewProvider>{entry==='onboarding'?<LogoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} locale="en" refresh={refresh}/>:<PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} professional={entry==='professional'?{id:staff,name:'Test'}:undefined} mediaKind={entry==='cover'?'cover':'logo'} locale="en" refresh={refresh}/>}</PreviewProvider>);
 await screen.findByText('Selected photo \u00b7 not saved');await act(async()=>fireEvent.press(screen.getByTestId(`photo-picker-${kind}`)));
 await waitFor(()=>expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1));expect(refresh).not.toHaveBeenCalled();expect(global.fetch).not.toHaveBeenCalled();
});
it('releases the logo operation before the independent cover picker is opened',async()=>{
 const refresh=jest.fn().mockResolvedValue({business:{...fixtureBusiness,media:[{id:media,kind:'logo'}]}});
 await render(<PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} locale="en" refresh={refresh}/><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} mediaKind="cover" locale="en" refresh={refresh}/></PreviewProvider>);
 await act(async()=>fireEvent.press(screen.getByTestId('photo-picker-logo')));await screen.findByRole('button',{name:'Upload photo'});await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Upload photo'})));
 await waitFor(()=>expect(screen.queryByText('Selected photo \u00b7 not saved')).toBeNull());await act(async()=>fireEvent.press(screen.getByTestId('photo-picker-cover')));await waitFor(()=>expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(2));expect(ImagePicker.launchImageLibraryAsync).toHaveBeenLastCalledWith(expect.objectContaining({allowsEditing:true,aspect:[16,9]}));
});
it('does not abort the system photo picker when iOS becomes inactive',async()=>{
 let listener!:(state:import('react-native').AppStateStatus)=>void,complete!:(result:ImagePicker.ImagePickerResult)=>void;
 const originalListener=AppState.addEventListener;AppState.addEventListener=jest.fn((_event,callback)=>{listener=callback as unknown as (state:import('react-native').AppStateStatus)=>void;return {remove:jest.fn()};});
 try{await show();jest.mocked(ImagePicker.launchImageLibraryAsync).mockImplementationOnce(()=>new Promise(resolve=>{complete=resolve;}));await act(async()=>fireEvent.press(screen.getByTestId('photo-picker-logo')));await act(async()=>listener('inactive'));await act(async()=>complete({canceled:false,assets:[asset]}));await screen.findByText('Selected photo \u00b7 not saved');expect(screen.queryByText(/Photo operation cancelled/)).toBeNull();}finally{AppState.addEventListener=originalListener;}
});
it('automatically settles an absent cover operation and then saves the selected replacement in one Save',async()=>{
 const key=`rantelio.photo.v1.${mockActor}.${fixtureBusiness.id}.cover.none`,old={uri:'file:///old-pending.jpg',mimeType:'image/jpeg',fileName:'photo.jpg',fileSize:4},next='90000000-0000-4000-8000-000000000098';mockJournal.set(key,JSON.stringify({id:media,asset:old}));mockUUID.mockReturnValue(next);
 let committed:string|null=null;const sent:string[]=[],notices:string[]=[],unsubscribe=subscribeNotifications(e=>notices.push(e.code));
 global.fetch=jest.fn().mockImplementation(async(_url,init)=>{const id=(init.body as FormData).get('mediaId') as string;expect(JSON.parse(mockJournal.get(key)!).id).toBe(id);sent.push(id);committed=id;return {ok:true,json:async()=>({id})};});
 const refresh=async()=>({business:{...fixtureBusiness,media:committed?[{id:committed,kind:'cover'}]:[]}});
 try{await render(<PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} mediaKind="cover" locale="en" refresh={refresh}/></PreviewProvider>);await screen.findByText('Selected photo \u00b7 not saved');await act(async()=>fireEvent.press(screen.getByTestId('photo-picker-cover')));await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Upload photo'})));
 await waitFor(()=>expect(photoJournal()).toHaveLength(0));expect(sent).toEqual([media,next]);expect(screen.queryByText('Selected photo \u00b7 not saved')).toBeNull();expect(notices.filter(c=>c==='photoSaved')).toHaveLength(1);
 }finally{unsubscribe();}
});
it('persists the selected cover replacement across an interrupted old response and resumes without another identity',async()=>{
 const key=`rantelio.photo.v1.${mockActor}.${fixtureBusiness.id}.cover.none`,old={uri:'file:///old-pending.jpg',mimeType:'image/jpeg',fileName:'photo.jpg',fileSize:4},next='90000000-0000-4000-8000-000000000098';mockJournal.set(key,JSON.stringify({id:media,asset:old}));mockUUID.mockReturnValue(next);
 let committed:string|null=null;const sent:string[]=[];global.fetch=jest.fn().mockImplementation(async(_url,init)=>{const id=(init.body as FormData).get('mediaId') as string;sent.push(id);committed=id;if(sent.length===1)throw Error('response lost');return {ok:true,json:async()=>({id})};});
 const refresh=async()=>({business:{...fixtureBusiness,media:committed?[{id:committed,kind:'cover'}]:[]}}),tree=()=><PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} mediaKind="cover" locale="en" refresh={refresh}/></PreviewProvider>;
 let view=await render(tree());await screen.findByText('Selected photo \u00b7 not saved');await act(async()=>fireEvent.press(screen.getByTestId('photo-picker-cover')));await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Upload photo'})));await screen.findByRole('button',{name:'Retry upload'});
 expect(JSON.parse(mockJournal.get(key)!).replacement).toMatchObject({id:next,asset:{uri:'file:///converted.jpg'}});await view.unmount();view=await render(tree());await screen.findByText('Selected photo \u00b7 not saved');await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Retry upload'})));
 await waitFor(()=>expect(photoJournal()).toHaveLength(0));expect(sent).toEqual([media,next]);expect(mockUUID).toHaveBeenCalledTimes(1);await view.unmount();
});

it('keeps selection and unlocks after permission rejection with an explicit Settings action',async()=>{
 await pickedPhoto();jest.mocked(ImagePicker.launchImageLibraryAsync).mockRejectedValueOnce(Error('Permission denied'));await act(async()=>fireEvent.press(screen.getByTestId('photo-picker-logo')));await screen.findByText(/Photo access is unavailable/);expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();
 const settings=jest.spyOn(Linking,'openSettings').mockResolvedValue();try{await fireEvent.press(screen.getByRole('button',{name:'Open device Settings'}));expect(settings).toHaveBeenCalledTimes(1);}finally{settings.mockRestore();}
});
it('a cancelled cover picker releases its own lock for the next selection',async()=>{
 const refresh=jest.fn().mockResolvedValue({business:fixtureBusiness});await render(<PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} mediaKind="cover" locale="en" refresh={refresh}/></PreviewProvider>);jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({canceled:true,assets:null});await act(async()=>fireEvent.press(screen.getByTestId('photo-picker-cover')));expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();await act(async()=>fireEvent.press(screen.getByTestId('photo-picker-cover')));await screen.findByText('Selected photo \u00b7 not saved');expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(2);
});
it('ignores a late journal restoration after the user has selected a newer photo',async()=>{
 const read=jest.mocked(SecureStore.getItemAsync),original=read.getMockImplementation()!,key=`rantelio.photo.v1.${mockActor}.${fixtureBusiness.id}.logo.none`;let finish!:(value:string)=>void,delayed=false;
 read.mockImplementation((name,...args)=>{if(name===key&&!delayed){delayed=true;return new Promise(resolve=>{finish=resolve;});}return original(name,...args);});
 try{await show();await act(async()=>fireEvent.press(screen.getByTestId('photo-picker-logo')));await screen.findByText('Selected photo \u00b7 not saved');await act(async()=>finish(JSON.stringify({id:media,asset:{uri:'file:///stale.jpg',mimeType:'image/jpeg',fileName:'photo.jpg',fileSize:4}})));await startPhoto();await screen.findByText('No photo');expect(NativeFile).toHaveBeenCalledWith('file:///converted.jpg');}finally{read.mockImplementation(original);}
});

it('does not emit success for choosing a file or an HTTP201 without authoritative attachment',async()=>{
 const events=jest.fn(),off=subscribeNotifications(events);try{const refresh=jest.fn().mockResolvedValue({business:{...fixtureBusiness,media:[]}});await pickedPhoto(refresh);expect(events).not.toHaveBeenCalled();await startPhoto();await screen.findByText(/Server did not confirm the photo/);expect(events.mock.calls.some(([event])=>event.kind==='success')).toBe(false);expect(screen.getByText('Selected photo \u00b7 not saved')).toBeTruthy();}finally{off();}
});

for(const enabled of [false,true])it(`shows immediate photo visibility only when the installed capability confirms it: ${enabled}`,async()=>{
 await render(<PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,editingEnabled:true,postApprovalEditsEnabled:enabled,media:[]}} locale="en" refresh={async()=>null}/></PreviewProvider>);
 const message='Saved changes and photos are applied immediately without another review. Your publication and verification status stay unchanged.';
 if(enabled)expect(screen.getByText(message)).toBeOnTheScreen();else expect(screen.queryByText(message)).toBeNull();
});

it('encodes an actual 16:9 cover rectangle and retains output dimensions for safe diagnostics',async()=>{
 mockSave.mockResolvedValueOnce({uri:'file:///cover.jpg',base64:'YWJjZA==',width:1600,height:900});
 const photo=await prepareBusinessPhoto(asset,true);expect(mockCrop).toHaveBeenCalledWith({originX:0,originY:150,width:1600,height:900});expect(photo).toMatchObject({width:1600,height:900,mimeType:'image/jpeg',fileSize:4});
});

it('replaces an expired cover identity only after positive retirement and fresh authoritative absence',async()=>{
 const previous=process.env.EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED;process.env.EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED='true';
 const key=`rantelio.photo.v1.${mockActor}.${fixtureBusiness.id}.cover.none`,next='90000000-0000-4000-8000-000000000098';
 mockJournal.set(key,JSON.stringify({id:media,asset:{uri:'file:///expired.jpg',mimeType:'image/jpeg',fileName:'photo.jpg',fileSize:4}}));mockUUID.mockReturnValue(next);
 let committed:string|null=null;const sent:string[]=[];
 global.fetch=jest.fn().mockImplementation(async(_url,init)=>{
  if(typeof init.body==='string'){expect(JSON.parse(init.body)).toMatchObject({operation:'recover',mediaId:media});return {ok:true,json:async()=>({id:media,state:'retired'})};}
  const id=(init.body as FormData).get('mediaId') as string;expect(JSON.parse(mockJournal.get(key)!).id).toBe(id);sent.push(id);committed=id;return {ok:true,json:async()=>({id})};
 });
 try{
  await render(<PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} mediaKind="cover" locale="en" refresh={async()=>({business:{...fixtureBusiness,media:committed?[{id:committed,kind:'cover'}]:[]}})}/></PreviewProvider>);
  await screen.findByText('Selected photo \u00b7 not saved');await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Retry upload'})));
  await waitFor(()=>expect(photoJournal()).toHaveLength(0));expect(sent).toEqual([next]);
 }finally{if(previous===undefined)delete process.env.EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED;else process.env.EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED=previous;}
});

it('retains a missing-file operation without rotating identities until a replacement is selected',async()=>{
 const previous=process.env.EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED;process.env.EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED='true';
 const native=jest.mocked(NativeFile),original=native.getMockImplementation()!;
 native.mockImplementation((...args)=>Object.assign(original(...args),{exists:false}));
 const key=`rantelio.photo.v1.${mockActor}.${fixtureBusiness.id}.cover.none`,value=JSON.stringify({id:media,asset:{uri:'file:///missing.jpg',mimeType:'image/jpeg',fileName:'photo.jpg',fileSize:4}});mockJournal.set(key,value);
 try{
  await render(<PreviewProvider><PhotoFields actor={mockActor} business={{...fixtureBusiness,status:'draft',media:[]}} mediaKind="cover" locale="en" refresh={async()=>({business:{...fixtureBusiness,media:[]}})}/></PreviewProvider>);
  await screen.findByText('Selected photo \u00b7 not saved');await act(async()=>fireEvent.press(screen.getByRole('button',{name:'Retry upload'})));
  expect(global.fetch).not.toHaveBeenCalled();expect(mockUUID).not.toHaveBeenCalled();expect(mockJournal.get(key)).toBe(value);expect(screen.queryByLabelText('Photo operation in progress')).toBeNull();
 }finally{native.mockImplementation(original);if(previous===undefined)delete process.env.EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED;else process.env.EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED=previous;}
});
