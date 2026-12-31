import {useEffect} from 'react';
import {act,render,screen,userEvent,waitFor} from '@testing-library/react-native';
import type {AppStateStatus} from 'react-native';
import {AppState,Text,TextInput,View} from 'react-native';
import {AuthProvider,useAuth,authValidationTimeout} from './lib/auth-context';
import {nativeDiagnostics} from './lib/native-diagnostics';
import {writeNativeMode} from './lib/native-mode';
const actor='10000000-0000-4000-8000-000000000003',other='10000000-0000-4000-8000-000000000004';
const access=(id=actor,memberships=[{businessId:'30000000-0000-4000-8000-000000000099',businessName:'Fictional studio',role:'owner'}])=>({profile:{id,displayName:'Fictional owner',locale:'en'},platformAdmin:false,memberships});
const mockUser=jest.fn(),mockRpc=jest.fn(),mockStart=jest.fn(),mockStop=jest.fn();let mockEvent:(event:string,session?:unknown)=>void;
jest.mock('./lib/auth-client',()=>({authClient:{auth:{getUser:()=>mockUser(),onAuthStateChange:(callback:typeof mockEvent)=>{mockEvent=callback;return {data:{subscription:{unsubscribe:jest.fn()}}};},startAutoRefresh:()=>mockStart(),stopAutoRefresh:()=>mockStop()},rpc:()=>mockRpc()}}));
const actions:{refresh?:()=>Promise<void>}={};const refresh=()=>actions.refresh!();let foreground:(state:AppStateStatus)=>void;
function Consumer(){const auth=useAuth();useEffect(()=>{actions.refresh=auth.refresh;},[auth.refresh]);return <View><Text>{auth.access?.profile.id??'no-access'}</Text><Text>{auth.loading?'restoring':'mounted'}</Text><Text>{auth.networkError?'reconnecting':'online'}</Text><Text>{auth.access?.memberships.length??-1}</Text><TextInput accessibilityLabel="Unsaved field" defaultValue="Retained draft"/></View>;}
beforeEach(()=>{Object.defineProperty(AppState,'currentState',{configurable:true,value:'active',writable:true});mockUser.mockReset().mockResolvedValue({data:{user:{id:actor,email_confirmed_at:'2026-12-01'}},error:null});mockRpc.mockReset().mockResolvedValue({data:access(),error:null});jest.spyOn(AppState,'addEventListener').mockImplementation((_event,callback)=>{foreground=callback;return {remove:jest.fn()};});});
afterEach(()=>jest.restoreAllMocks());
async function show(){await render(<AuthProvider><Consumer/></AuthProvider>);await screen.findByText(actor);}
it.each(['user','rpc','schema'])('keeps the same actor and draft during a transient %s failure, then recovers',async kind=>{
 await show();await userEvent.setup().type(screen.getByLabelText('Unsaved field'),' plus edits');
 if(kind==='user')mockUser.mockResolvedValueOnce({data:{user:null},error:{status:503,code:'unexpected_failure'}});
 if(kind==='rpc')mockRpc.mockResolvedValueOnce({data:null,error:{code:'PGRST000'}});
 if(kind==='schema')mockRpc.mockResolvedValueOnce({data:{incompatible:true},error:null});
 await act(()=>refresh());expect(screen.getByText(actor)).toBeTruthy();expect(screen.getByText('reconnecting')).toBeTruthy();expect(screen.getByLabelText('Unsaved field').props.defaultValue).toBe('Retained draft');
 await act(()=>refresh());expect(screen.getByText('online')).toBeTruthy();expect(screen.getByText(actor)).toBeTruthy();
});
it('does not unmount same-session editors during TOKEN_REFRESHED and SIGNED_IN',async()=>{
 await show();let release!:(value:unknown)=>void;mockUser.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
 await act(async()=>mockEvent('TOKEN_REFRESHED',{user:{id:actor}}));await waitFor(()=>expect(mockUser).toHaveBeenCalledTimes(2));expect(screen.queryByText('restoring')).toBeNull();expect(screen.getByText(actor)).toBeTruthy();
 await act(async()=>release({data:{user:{id:actor,email_confirmed_at:'2026-12-01'}},error:null}));await act(async()=>mockEvent('SIGNED_IN',{user:{id:actor}}));await waitFor(()=>expect(mockUser).toHaveBeenCalledTimes(3));expect(screen.getByText(actor)).toBeTruthy();
});
it('rejects stale refresh after logout/account switch, and removes genuinely revoked access',async()=>{
 await show();let release!:(value:unknown)=>void;mockRpc.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));let pending!:Promise<void>;
 await act(async()=>{pending=refresh();});await act(async()=>mockEvent('SIGNED_OUT'));expect(screen.getByText('no-access')).toBeTruthy();
 mockUser.mockResolvedValue({data:{user:{id:other,email_confirmed_at:'2026-12-01'}},error:null});mockRpc.mockResolvedValue({data:access(other),error:null});await act(async()=>mockEvent('SIGNED_IN',{user:{id:other}}));await screen.findByText(other);
 await act(async()=>{release({data:access(),error:null});await pending;});expect(screen.queryByText(actor)).toBeNull();
 mockUser.mockResolvedValueOnce({data:{user:null},error:{status:401,code:'session_not_found'}});await act(()=>refresh());expect(screen.getByText('no-access')).toBeTruthy();
});
it('applies an authoritative membership revocation and preserves the actor on foreground network loss',async()=>{
 await show();mockRpc.mockResolvedValueOnce({data:access(actor,[]),error:null});await act(()=>refresh());expect(screen.getByText('0')).toBeTruthy();
 mockUser.mockRejectedValueOnce(Error('offline'));await act(async()=>foreground('active'));await screen.findByText('reconnecting');expect(screen.getByText(actor)).toBeTruthy();await act(async()=>foreground('background'));expect(mockStop).toHaveBeenCalled();
});
it('retains the actor on timeout and ignores an older overlapping successful membership read',async()=>{
 await show();jest.useFakeTimers();mockUser.mockImplementationOnce(()=>new Promise(()=>{}));let timed!:Promise<void>;
 await act(async()=>{timed=refresh();await jest.advanceTimersByTimeAsync(authValidationTimeout);await timed;});expect(screen.getByText(actor)).toBeTruthy();expect(screen.getByText('reconnecting')).toBeTruthy();jest.useRealTimers();
 let release!:(value:unknown)=>void;mockRpc.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));let earlier!:Promise<void>;await act(async()=>{earlier=refresh();});mockRpc.mockResolvedValueOnce({data:access(actor,[]),error:null});await act(()=>refresh());await act(async()=>{release({data:access(),error:null});await earlier;});expect(screen.getByText('0')).toBeTruthy();
 const diagnostics=JSON.stringify(nativeDiagnostics());expect(diagnostics).not.toContain(actor);expect(diagnostics).not.toContain('Retained draft');expect(diagnostics).toContain('refresh-recoverable');
});
it('invalidates an in-flight mode transition through the real SIGNED_OUT lifecycle',async()=>{
 await show();let release!:()=>void;const storage={getItem:async()=>null,setItem:()=>new Promise<void>(resolve=>{release=resolve;}),removeItem:async()=>{}};
 const transition=writeNativeMode(storage,actor,'customer',()=>true);await waitFor(()=>expect(release).toBeDefined());await act(async()=>mockEvent('SIGNED_OUT'));release();expect(await transition).toBe(false);expect(screen.getByText('no-access')).toBeTruthy();
});
