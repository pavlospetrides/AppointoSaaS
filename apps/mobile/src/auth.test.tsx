import { act,render,screen,waitFor } from '@testing-library/react-native';
import { Text,AppState } from 'react-native';
import type { AppStateStatus } from 'react-native';
import { AuthProvider,useAuth } from './lib/auth-context';
import {cacheBusinessCard,getCachedBusinessCard} from './lib/business-card-cache';
import {fixtureBusiness} from '../../../tests/e2e/customer-booking-fixture';
import {defaultCardStyle} from '@rantelio/contracts';
import { authClient } from './lib/auth-client';
jest.mock('./lib/auth-client',()=>({authClient:{auth:{getUser:jest.fn(),onAuthStateChange:jest.fn(),startAutoRefresh:jest.fn(),stopAutoRefresh:jest.fn()},rpc:jest.fn()}}));
function State() {const {access,loading,networkError}=useAuth();return <Text>{loading ? 'restoring':networkError ? 'network':access?.profile.displayName ?? 'signed-out'}</Text>;}
function RecoveryState() {const {recovery}=useAuth();return <Text>{recovery ? 'verified-recovery':'no-recovery'}</Text>;}
const client=authClient!;
const mockUser=client.auth.getUser as jest.Mock;
const mockRpc=client.rpc as jest.Mock;
let eventCallback:(event:string)=>void;
beforeEach(()=>{
  jest.spyOn(AppState,'addEventListener').mockReturnValue({remove:jest.fn()});
  jest.clearAllMocks();mockUser.mockResolvedValue({data:{user:{id:'10000000-0000-4000-8000-000000000003',email_confirmed_at:'2026-12-01'}},error:null});
  mockRpc.mockResolvedValue({data:{profile:{id:'10000000-0000-4000-8000-000000000003',displayName:'Fictional customer',locale:'en'},memberships:[],platformAdmin:false},error:null});
  (client.auth.onAuthStateChange as jest.Mock).mockImplementation(callback=>{eventCallback=callback;return {data:{subscription:{unsubscribe:jest.fn()}}};});
});
afterEach(()=>jest.restoreAllMocks());
test('restores a validated session, refreshes only while active and clears live access on signout',async()=>{
  let stateListener:(value:AppStateStatus)=>void=()=>{};
  const listener=jest.spyOn(AppState,'addEventListener').mockImplementation((_event,callback)=>{stateListener=callback;return {remove:jest.fn()};});
  await render(<AuthProvider><State /></AuthProvider>);await act(async()=>stateListener('active'));
  await waitFor(()=>expect(screen.getByText('Fictional customer')).toBeOnTheScreen());expect(client.auth.startAutoRefresh).toHaveBeenCalled();
  await act(async()=>stateListener('background'));expect(client.auth.stopAutoRefresh).toHaveBeenCalled();
  cacheBusinessCard({actor:'10000000-0000-4000-8000-000000000003',business:fixtureBusiness,preferences:{teamMode:'solo',cardStyle:defaultCardStyle},at:Date.now()});
  await act(async()=>eventCallback('SIGNED_OUT'));expect(getCachedBusinessCard('10000000-0000-4000-8000-000000000003',fixtureBusiness.id)).toBeNull();expect(screen.getByText('signed-out')).toBeOnTheScreen();listener.mockRestore();
});
test('fails closed when the hosted live-access check rejects a stale or revoked membership',async()=>{
  mockRpc.mockResolvedValue({data:null,error:{code:'42501'}});
  await render(<AuthProvider><State /></AuthProvider>);await act(async()=>eventCallback('TOKEN_REFRESHED'));
  await waitFor(()=>expect(screen.getByText('signed-out')).toBeOnTheScreen());expect(screen.queryByText('Fictional customer')).toBeNull();
});
test('keeps protected routes waiting through sign-in validation and ignores a late response after signout',async()=>{
  jest.useFakeTimers();
  try {
  mockUser.mockResolvedValue({data:{user:null},error:{status:401}});
  await render(<AuthProvider><State /></AuthProvider>);await act(async()=>{eventCallback('INITIAL_SESSION');jest.runOnlyPendingTimers();});await waitFor(()=>expect(screen.getByText('signed-out')).toBeOnTheScreen());
  let release:(value:unknown)=>void=()=>{};mockUser.mockImplementation(()=>new Promise(resolve=>{release=resolve;}));
  await act(async()=>{eventCallback('SIGNED_IN');jest.runOnlyPendingTimers();});await waitFor(()=>expect(screen.getByText('restoring')).toBeOnTheScreen());
  await act(async()=>eventCallback('SIGNED_OUT'));
  await act(async()=>release({data:{user:{id:'10000000-0000-4000-8000-000000000003',email_confirmed_at:'2026-12-01'}},error:null}));
  expect(screen.getByText('signed-out')).toBeOnTheScreen();expect(screen.queryByText('Fictional customer')).toBeNull();
  } finally {jest.useRealTimers();}
});
test('cancels validation queued before signout instead of restoring the old SDK identity',async()=>{
  jest.useFakeTimers();
  try {
    await render(<AuthProvider><State /></AuthProvider>);
    await act(async()=>{eventCallback('SIGNED_IN');eventCallback('SIGNED_OUT');jest.runOnlyPendingTimers();});
    expect(screen.getByText('signed-out')).toBeOnTheScreen();expect(mockRpc).not.toHaveBeenCalled();
  } finally {jest.useRealTimers();}
});
test('normal sign-in clears prior recovery proof; only the verified recovery event enables it',async()=>{
  await render(<AuthProvider><RecoveryState /></AuthProvider>);
  await act(async()=>eventCallback('SIGNED_IN'));expect(screen.getByText('no-recovery')).toBeOnTheScreen();
  await act(async()=>eventCallback('PASSWORD_RECOVERY'));expect(screen.getByText('verified-recovery')).toBeOnTheScreen();
  await act(async()=>eventCallback('SIGNED_IN'));expect(screen.getByText('no-recovery')).toBeOnTheScreen();
});
