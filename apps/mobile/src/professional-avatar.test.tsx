import {act,fireEvent,render,screen,waitFor} from '@testing-library/react-native';
import {AppState} from 'react-native';
import {notifySuccess} from '@rantelio/api-client/feedback';
import {ProfessionalAvatar} from './components/professional-avatar';
import {PreviewProvider} from './lib/preview-context';
const mockResolve=jest.fn();
jest.mock('./lib/media-origin',()=>({resolveMediaOrigin:()=>mockResolve(),mediaDiscoveryEnabled:()=>true,currentMediaOrigin:()=>null,mediaTunnelHeaders:()=>undefined}));
jest.mock('./lib/auth-client',()=>({authClient:null}));
jest.mock('expo-image',()=>({Image:jest.requireActual('react-native').View}));
const id='30000000-0000-4000-8000-000000000001',staffId='60000000-0000-4000-8000-000000000001';
beforeEach(()=>{mockResolve.mockResolvedValue('https://current.trycloudflare.com');});
it('resolves a live endpoint without requiring a previous upload to initialize it',async()=>{
 await render(<PreviewProvider><ProfessionalAvatar business={{id,media:[]}} staffId={staffId} name="Test Employee"/></PreviewProvider>);
 await waitFor(()=>expect(screen.getByLabelText('Test Employee').props.source.uri).toContain('https://current.trycloudflare.com/api/business-media/professional/'));
 const image=screen.getByLabelText('Test Employee');
 expect(image.props.cachePolicy).toBe('none');
 fireEvent(image,'error',{});
 expect(await screen.findByText('TE')).toBeOnTheScreen();
});
it('retries a previously missing image on foreground and resolves the rotated origin',async()=>{
 const original=AppState.addEventListener;let changed:(value:string)=>void=()=>{};
 AppState.addEventListener=jest.fn((_event,callback)=>{changed=callback as (value:string)=>void;return {remove:jest.fn()};});
 try{
  await render(<PreviewProvider><ProfessionalAvatar business={{id,media:[]}} staffId={staffId} name="Test Employee"/></PreviewProvider>);
  await waitFor(()=>expect(screen.getByLabelText('Test Employee').props.source?.uri).toContain('current.trycloudflare.com'));
  await fireEvent(screen.getByLabelText('Test Employee'),'error',{});expect(screen.getByText('TE')).toBeOnTheScreen();
  mockResolve.mockResolvedValue('https://rotated.trycloudflare.com');await act(()=>changed('active'));
  await waitFor(()=>expect(screen.getByLabelText('Test Employee').props.source?.uri).toContain('rotated.trycloudflare.com'));
 }finally{AppState.addEventListener=original;}
});
it('refreshes after replacement/deletion and never reuses a previous tenant image',async()=>{
 const tree=(business:string,mediaId?:string)=><PreviewProvider><ProfessionalAvatar business={{id:business,media:mediaId?[{id:mediaId,kind:'professional',staffId}]:[]}} staffId={staffId} name="Test Employee"/></PreviewProvider>;
 const view=await render(tree(id,'90000000-0000-4000-8000-000000000001'));
 await waitFor(()=>expect(screen.getByLabelText('Test Employee').props.source?.uri).toContain(id));
 await fireEvent(screen.getByLabelText('Test Employee'),'error',{});
 await view.rerender(tree(id,'90000000-0000-4000-8000-000000000002'));
 await waitFor(()=>expect(screen.getByLabelText('Test Employee').props.source?.uri).toContain(id));
 await view.rerender(tree(id));await waitFor(()=>expect(screen.getByLabelText('Test Employee').props.source?.uri).toContain(id));
 const next='30000000-0000-4000-8000-000000000002';await view.rerender(tree(next));
 await waitFor(()=>expect(screen.getByLabelText('Test Employee').props.source?.uri).toContain(next));
});
it('keeps initials when endpoint discovery fails without borrowing a stale endpoint',async()=>{
 mockResolve.mockRejectedValue(Error('OFFLINE'));
 await render(<PreviewProvider><ProfessionalAvatar businessId={id} staffId={staffId} name="Test Employee"/></PreviewProvider>);
 await waitFor(()=>expect(screen.getByText('TE')).toBeOnTheScreen());expect(screen.getByLabelText('Test Employee').props.source).toBeUndefined();
});
it('invalidates an image immediately after a confirmed photo deletion',async()=>{
 await render(<PreviewProvider><ProfessionalAvatar businessId={id} staffId={staffId} name="Test Employee"/></PreviewProvider>);
 await waitFor(()=>expect(screen.getByLabelText('Test Employee').props.source?.uri).toContain(id));
 await fireEvent(screen.getByLabelText('Test Employee'),'error',{});
 await act(()=>notifySuccess('photoRemoved'));
 await waitFor(()=>expect(screen.getByLabelText('Test Employee').props.source?.uri).toContain(id));
});
it('uses the public catalogue slug without attaching a private owner session',async()=>{
 await render(<PreviewProvider><ProfessionalAvatar businessId={id} businessSlug="fictional-studio" staffId={staffId} name="Test Employee"/></PreviewProvider>);
 await waitFor(()=>expect(screen.getByLabelText('Test Employee').props.source?.uri).toContain('?slug=fictional-studio'));
 expect(screen.getByLabelText('Test Employee').props.source.headers).toBeUndefined();
});
