import {nativeActorChanged} from './lib/native-mode';
import {Text} from 'react-native';
import {renderRouter,screen} from 'expo-router/testing-library';
import {userEvent,waitFor} from '@testing-library/react-native';
import {AuthScreen,AuthCallback} from './features/auth';
import {PreviewProvider} from './lib/preview-context';
import * as Linking from 'expo-linking';

const mockModes=new Map<string,string>();
let mockMetadata:Record<string,unknown>={};let mockAccessFailure=false;let mockUrl:string|null=null;
jest.mock('./features/customer-account',()=>({AccountSettings:()=>null}));
jest.mock('./lib/native-push',()=>({removePushDevice:jest.fn()}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>({access:null,refresh:async()=>{},recovery:false,setRecovery:()=>{}})}));
jest.mock('./lib/booking-client',()=>({bookingStorage:{getItem:async(key:string)=>mockModes.get(key)??null,setItem:async()=>{},removeItem:async()=>{}}}));
jest.mock('./lib/auth-client',()=>({authClient:{auth:{
  signUp:async(input:{options:{data:Record<string,unknown>}})=>{mockMetadata=input.options.data;return {error:null};},
  signInWithPassword:async()=>({data:{user:{id:'10000000-0000-4000-8000-000000000003'}},error:null}),
  getUser:async()=>({data:{user:{id:'10000000-0000-4000-8000-000000000003',email_confirmed_at:'2026-12-01',user_metadata:mockMetadata}},error:null}),
},rpc:async()=>mockAccessFailure?{data:null,error:{code:'offline'}}:{data:{profile:{id:'10000000-0000-4000-8000-000000000003',displayName:'Fictional professional',locale:'en'},memberships:[],platformAdmin:false},error:null}}}));

beforeEach(()=>{nativeActorChanged('10000000-0000-4000-8000-000000000003');mockModes.clear();mockMetadata={};mockAccessFailure=false;mockUrl=null;jest.spyOn(Linking,'createURL').mockImplementation(path=>`rantelio-dev://${path}`);jest.spyOn(Linking,'useURL').mockImplementation(()=>mockUrl);});
async function show(mode:'login'|'register'){
  return renderRouter({login:()=> <PreviewProvider><AuthScreen mode={mode}/></PreviewProvider>,index:()=> <Text>Customer home destination</Text>,onboarding:()=> <Text>Business setup destination</Text>,'business-hub':()=> <Text>Business workspace destination</Text>,account:()=> <Text>Customer account destination</Text>},{initialUrl:'/login'});
}
async function credentials(){
  await userEvent.type(screen.getByLabelText('Email address'),'fictional@rantelio.invalid');
  await userEvent.type(screen.getByLabelText('Password'),'fictional-password');
}
it('professional selection survives the actual registration form and subsequent verified login',async()=>{
  const view=await show('register');
  await userEvent.type(screen.getByLabelText('Your name'),'Fictional professional');
  await credentials();await userEvent.press(screen.getByRole('button',{name:'Business owner'}));
  await userEvent.press(screen.getByRole('button',{name:'Create an account'}));
  await waitFor(()=>expect(mockMetadata.onboarding_intent).toBe('professional'));
  expect(mockMetadata).not.toHaveProperty('role');expect(mockMetadata).not.toHaveProperty('business_id');
  await view.unmount();await show('login');await credentials();await userEvent.press(screen.getByRole('button',{name:'Log in'}));
  expect(await screen.findByText('Business setup destination')).toBeOnTheScreen();
});
it('customer signup retains the customer destination after verified login',async()=>{
  mockMetadata={onboarding_intent:'customer'};await show('login');await credentials();
  await userEvent.press(screen.getByRole('button',{name:'Log in'}));
  expect(await screen.findByText('Customer home destination')).toBeOnTheScreen();
});
it('an access failure leaves the professional on the login screen with a recoverable error',async()=>{
  mockMetadata={onboarding_intent:'professional'};mockAccessFailure=true;await show('login');await credentials();
  await userEvent.press(screen.getByRole('button',{name:'Log in'}));
  expect(await screen.findByText('Unable to complete the request. Check your connection and try again.')).toBeOnTheScreen();
  expect(screen.queryByText('Business setup destination')).toBeNull();
  mockAccessFailure=false;await userEvent.press(screen.getByRole('button',{name:'Log in'}));
  expect(await screen.findByText('Business setup destination')).toBeOnTheScreen();
});
it('resumes a verified professional from a tokenless callback after interruption without exchanging another token',async()=>{
 mockMetadata={onboarding_intent:'professional'};mockUrl='rantelio-dev://auth/callback';
 await renderRouter({index:()=> <PreviewProvider><AuthCallback/></PreviewProvider>,onboarding:()=> <Text>Resumed verified callback</Text>});
 expect(await screen.findByText('Resumed verified callback')).toBeOnTheScreen();
});
it('does not resume a malformed token callback using an existing session',async()=>{
 mockMetadata={onboarding_intent:'professional'};mockUrl='rantelio-dev://auth/callback#token_hash=bad&type=signup';
 await renderRouter({index:()=> <PreviewProvider><AuthCallback/></PreviewProvider>,onboarding:()=> <Text>Wrong resume</Text>});
 expect(await screen.findByText('Check your credentials and email verification, then try again.')).toBeOnTheScreen();expect(screen.queryByText('Wrong resume')).toBeNull();
});

it('restores a saved customer choice on login despite professional signup intent',async()=>{
 mockMetadata={onboarding_intent:'professional'};mockModes.set('rantelio.mode.10000000-0000-4000-8000-000000000003','customer');await show('login');await credentials();await userEvent.press(screen.getByRole('button',{name:'Log in'}));expect(await screen.findByText('Customer home destination')).toBeOnTheScreen();
});
it('does not borrow another account customer preference',async()=>{
 mockMetadata={onboarding_intent:'professional'};mockModes.set('rantelio.mode.another-actor','customer');await show('login');await credentials();await userEvent.press(screen.getByRole('button',{name:'Log in'}));expect(await screen.findByText('Business setup destination')).toBeOnTheScreen();
});

it('rejects a development-scheme callback when the configured app uses the staging scheme',async()=>{
 jest.spyOn(Linking,'createURL').mockImplementation(path=>`rantelio-staging://${path}`);mockUrl='rantelio-dev://auth/callback';
 await renderRouter({index:()=> <PreviewProvider><AuthCallback/></PreviewProvider>,onboarding:()=> <Text>Cross-environment resume</Text>});
 expect(await screen.findByText('Check your credentials and email verification, then try again.')).toBeOnTheScreen();expect(screen.queryByText('Cross-environment resume')).toBeNull();
});
