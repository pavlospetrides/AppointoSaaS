import {Text} from 'react-native';
import {renderRouter} from 'expo-router/testing-library';
import {screen,userEvent,waitFor} from '@testing-library/react-native';
import {loadOnboarding} from '@rantelio/api-client';
import type {OnboardingSnapshot} from '@rantelio/contracts';
import {BusinessHubScreen} from './features/business-hub';
import {professionalBusinessKey} from './features/professional-resume';
import {PreviewProvider} from './lib/preview-context';
const mockActor='10000000-0000-4000-8000-000000000003',mockFirst='30000000-0000-4000-8000-000000000001',mockSecond='30000000-0000-4000-8000-000000000002';
const mockStorage=new Map<string,string>(),mockGet=jest.fn(async(key:string)=>mockStorage.get(key)??null);
jest.mock('./lib/booking-client',()=>({bookingStorage:{getItem:(key:string)=>mockGet(key),setItem:async(key:string,value:string)=>{mockStorage.set(key,value);}}}));
jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>({loading:false,access:{profile:{id:mockActor},memberships:[{businessId:mockFirst,businessName:'First fixture',role:'owner'},{businessId:mockSecond,businessName:'Second fixture',role:'owner'}]}})}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),loadOnboarding:jest.fn()}));
beforeEach(()=>{jest.clearAllMocks();mockStorage.clear();jest.mocked(loadOnboarding).mockResolvedValue({business:{status:'published'},readiness:{configurationReady:true}} as OnboardingSnapshot);});
const show=()=>renderRouter({index:()=> <PreviewProvider><BusinessHubScreen/></PreviewProvider>,onboarding:()=> <Text>Wizard</Text>});
it('offers the selector instead of silently choosing the mockFirst of several businesses',async()=>{
 await show();await waitFor(()=>expect(mockGet).toHaveBeenCalled());expect(screen.getByRole('button',{name:'First fixture'})).toBeTruthy();expect(screen.getByRole('button',{name:'Second fixture'})).toBeTruthy();expect(loadOnboarding).not.toHaveBeenCalled();
});
it('restores the selected authorized business across remounts',async()=>{
 const view=await show();await userEvent.setup().press(screen.getByRole('button',{name:'Second fixture'}));await waitFor(()=>expect(loadOnboarding).toHaveBeenCalledWith(expect.anything(),mockSecond));expect(mockStorage.get(professionalBusinessKey(mockActor))).toBe(mockSecond);await view.unmount();jest.mocked(loadOnboarding).mockClear();await show();await waitFor(()=>expect(loadOnboarding).toHaveBeenCalledWith(expect.anything(),mockSecond));
});
it('ignores a saved business whose membership was revoked',async()=>{
 mockStorage.set(professionalBusinessKey(mockActor),'revoked');await show();await waitFor(()=>expect(mockGet).toHaveBeenCalled());expect(loadOnboarding).not.toHaveBeenCalled();
});
