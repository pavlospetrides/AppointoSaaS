import {nativeActorChanged} from './lib/native-mode';
import {act,screen,userEvent,waitFor} from '@testing-library/react-native';
import {Link,router} from 'expo-router';
import {Stack} from 'expo-router/stack';
import {useState} from 'react';
import {renderRouter} from 'expo-router/testing-library';
import {Pressable,Text} from 'react-native';
import {getPostAuthDestination} from '@rantelio/api-client';
import {ProfessionalResumeBridge,CustomerModeSwitch,professionalModeKey,useProfessionalMode} from './features/professional-resume';
import {PreviewProvider} from './lib/preview-context';
const mockActor='10000000-0000-4000-8000-000000000003',mockStorage=new Map<string,string>();let mockRecovery=false,mockLoading=false;
const mockGet=jest.fn(async(key:string)=>mockStorage.get(key)??null);
jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>({loading:mockLoading,recovery:mockRecovery,access:{profile:{id:mockActor}}})}));
jest.mock('./lib/booking-client',()=>({bookingStorage:{getItem:(key:string)=>mockGet(key),setItem:async(key:string,value:string)=>{mockStorage.set(key,value);}}}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),getPostAuthDestination:jest.fn()}));
beforeEach(()=>{nativeActorChanged('10000000-0000-4000-8000-000000000003');jest.clearAllMocks();mockStorage.clear();mockRecovery=false;mockLoading=false;jest.mocked(getPostAuthDestination).mockResolvedValue('/onboarding');});
async function render(path='/'){await renderRouter({index:()=> <PreviewProvider><ProfessionalResumeBridge/><Text>Customer home</Text></PreviewProvider>,account:()=> <PreviewProvider><ProfessionalResumeBridge/><Text>Explicit account</Text></PreviewProvider>,onboarding:()=> <Text>Resumed wizard</Text>},{initialUrl:path});}
it('resumes a professional from the initial default entry using fresh actor-bound resolution',async()=>{await render();await screen.findByText('Resumed wizard');expect(getPostAuthDestination).toHaveBeenCalledWith(expect.anything(),{expectedActorId:mockActor,mode:null});});
it('retains the explicit customer mode on restart',async()=>{mockStorage.set(professionalModeKey(mockActor),'customer');await render();await waitFor(()=>expect(mockGet).toHaveBeenCalled());expect(screen.getByText('Customer home')).toBeTruthy();expect(getPostAuthDestination).not.toHaveBeenCalled();});
it('does not intercept an explicit account destination or a recovery session',async()=>{await render('/account');expect(screen.getByText('Explicit account')).toBeTruthy();expect(getPostAuthDestination).not.toHaveBeenCalled();});
it('leaves password recovery routing separate',async()=>{mockRecovery=true;await render();expect(screen.getByText('Customer home')).toBeTruthy();expect(getPostAuthDestination).not.toHaveBeenCalled();});
it('persists customer choice before changing mode',async()=>{await renderRouter({index:()=> <Text>Customer home</Text>,account:()=> <PreviewProvider><CustomerModeSwitch actor={mockActor}/></PreviewProvider>},{initialUrl:'/account'});await userEvent.setup().press(screen.getByRole('button',{name:'Switch to customer mode'}));await screen.findByText('Customer home');expect(mockStorage.get(professionalModeKey(mockActor))).toBe('customer');});
it('retries restoration after a loading transition cancels the first pending resolution',async()=>{
 let release!:(value:string|null)=>void;mockGet.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
 function Entry(){const [tick,setTick]=useState(0);return <PreviewProvider><ProfessionalResumeBridge/><Pressable accessibilityRole="button" accessibilityLabel="Toggle loading" onPress={()=>{mockLoading=!mockLoading;setTick(v=>v+1);}}><Text>{tick}</Text></Pressable></PreviewProvider>;}
 await renderRouter({index:Entry,onboarding:()=> <Text>Resumed wizard</Text>});await waitFor(()=>expect(mockGet).toHaveBeenCalled());const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Toggle loading'}));await act(async()=>release(null));await user.press(screen.getByRole('button',{name:'Toggle loading'}));await screen.findByText('Resumed wizard');expect(getPostAuthDestination).toHaveBeenCalledTimes(1);
});

it('does not let an unfocused business screen overwrite another account customer mode',async()=>{
 let changeActor!:(actor:string)=>void;
 function Business(){const [actor,setActor]=useState(mockActor);changeActor=setActor;useProfessionalMode(actor);return <Link href="/account">Go to account</Link>;}
 await renderRouter({_layout:()=> <Stack/>,index:Business,account:()=> <Text>Foreground account</Text>});await waitFor(()=>expect(mockStorage.get(professionalModeKey(mockActor))).toBe('business'));await userEvent.setup().press(screen.getByRole('link',{name:'Go to account'}));await screen.findByText('Foreground account');
 const other='10000000-0000-4000-8000-000000000004';mockStorage.set(professionalModeKey(other),'customer');await act(async()=>changeActor(other));expect(mockStorage.get(professionalModeKey(other))).toBe('customer');
});

it('switches from nested business routes to Home without restoring business mode or Back history',async()=>{
 function Hub(){useProfessionalMode(mockActor);return <Link href="/onboarding">Open wizard</Link>;}
 function Wizard(){useProfessionalMode(mockActor,'30000000-0000-4000-8000-000000000001');return <PreviewProvider><CustomerModeSwitch actor={mockActor}/></PreviewProvider>;}
 await renderRouter({_layout:()=> <Stack/>,index:()=> <Text>Cleared customer Home</Text>,'business-hub':Hub,onboarding:Wizard},{initialUrl:'/business-hub'});const user=userEvent.setup();await user.press(screen.getByRole('link',{name:'Open wizard'}));await user.press(screen.getByRole('button',{name:'Switch to customer mode'}));await screen.findByText('Cleared customer Home');expect(mockStorage.get(professionalModeKey(mockActor))).toBe('customer');expect(router.canGoBack()).toBe(false);
});
