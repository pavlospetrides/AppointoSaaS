import {act,fireEvent,render,screen,userEvent,waitFor} from '@testing-library/react-native';
import * as Native from 'react-native';
import {Pressable,Text,View} from 'react-native';
import {renderRouter} from 'expo-router/testing-library';
import {Slot} from 'expo-router';
import type {AccountCommand,AccountProfile} from '@rantelio/contracts';
import {AuthProvider} from './lib/auth-context';
import {PreviewProvider,usePreview} from './lib/preview-context';
import {PreferencesBridge} from './features/customer-account';
import {NativeSettingsContent} from './features/native-settings';
import {NativePreferences} from './lib/native-preferences';
import {subscribeNotifications} from '@rantelio/api-client/feedback';
import {enableExplainedPush} from './lib/native-push';
const mockActor='10000000-0000-4000-8000-000000000003',mockStorage=new Map<string,string>(),mockAccount=jest.fn();
jest.mock('./lib/booking-client',()=>({bookingStorage:{getItem:async(key:string)=>mockStorage.get(key)??null,setItem:async(key:string,value:string)=>{mockStorage.set(key,value);},removeItem:async(key:string)=>{mockStorage.delete(key);}}}));
jest.mock('./lib/auth-client',()=>({authClient:{auth:{getUser:async()=>({data:{user:{id:mockActor,email_confirmed_at:'2026-12-01'}},error:null}),onAuthStateChange:(callback:(event:string,session:unknown)=>void)=>{queueMicrotask(()=>callback('INITIAL_SESSION',{user:{id:mockActor}}));return {data:{subscription:{unsubscribe:jest.fn()}}};},startAutoRefresh:jest.fn(),stopAutoRefresh:jest.fn()},rpc:async()=>({data:{profile:{id:mockActor,displayName:'Fictional owner',locale:'en'},memberships:[],platformAdmin:false},error:null})}}));
jest.mock('./lib/account-client',()=>({accountTransport:(...args:unknown[])=>mockAccount(...args)}));
jest.mock('./lib/native-push',()=>({pushConfigured:true,enableExplainedPush:jest.fn(),removePushDevice:jest.fn()}));
function Probe(){const {theme,setTheme}=usePreview();return <View><Text>{theme}</Text><Pressable accessibilityRole="button" accessibilityLabel="Choose dark" onPress={()=>setTheme('dark')}><Text>Change</Text></Pressable></View>;}
const profile={displayName:'Fictional owner',locale:'en',preferences:{appearance:'light',city:'',emailNotifications:false,pushNotifications:false}};
beforeEach(()=>{mockStorage.clear();mockAccount.mockReset();});
afterEach(()=>jest.restoreAllMocks());
it('does not let a delayed server profile overwrite a newer explicit appearance choice',async()=>{
 let release!:(value:unknown)=>void;mockAccount.mockImplementation(()=>new Promise(resolve=>{release=resolve;}));
 await render(<PreviewProvider><AuthProvider><PreferencesBridge/><Probe/></AuthProvider></PreviewProvider>);await userEvent.setup().press(screen.getByRole('button',{name:'Choose dark'}));expect(screen.getByText('dark')).toBeTruthy();
 await act(async()=>release(profile));expect(screen.getByText('dark')).toBeTruthy();
});
function SettingsLayout(){return <PreviewProvider><AuthProvider><PreferencesBridge/><Slot/></AuthProvider></PreviewProvider>;}
const settings=()=>renderRouter({_layout:SettingsLayout,settings:()=> <><NativeSettingsContent/><Probe/></>},{initialUrl:'/settings'});
it('retains offline appearance across restart, then confirms settings persistence without a global save',async()=>{
 let saved=structuredClone(profile) as AccountProfile,fail=true;
 mockAccount.mockImplementation(async(query:AccountCommand)=>{if(query.operation==='saveProfile'){if(fail)throw Error('offline');saved={displayName:query.displayName,locale:query.locale,preferences:query.preferences};return {accepted:true};}return saved;});
 let view=await settings();await screen.findByText('Saved and confirmed');await userEvent.setup().press(screen.getByRole('radio',{name:'Dark'}));await screen.findByText(/Your choice is retained/);expect(screen.getByText('dark')).toBeTruthy();await waitFor(()=>expect(mockStorage.get(`rantelio.preferences.v1.${mockActor}`)).toContain('dark'));await view.unmount();
 view=await settings();await screen.findByText(/Your choice is retained/);expect(screen.getByRole('radio',{name:'Dark'}).props.accessibilityState.checked).toBe(true);expect(screen.getByText('dark')).toBeTruthy();fail=false;await userEvent.setup().press(screen.getByRole('button',{name:'Retry'}));await screen.findByText('Saved and confirmed');expect(saved.preferences.appearance).toBe('dark');
 await fireEvent(screen.getByRole('switch',{name:'Email reminders'}),'valueChange',true);await waitFor(()=>expect(saved.preferences.emailNotifications).toBe(true));await view.unmount();
});
it('does not persist enabled push after actual permission denial',async()=>{
 mockAccount.mockResolvedValue(profile);jest.mocked(enableExplainedPush).mockResolvedValue('denied');await settings();await screen.findByText('Saved and confirmed');await fireEvent(screen.getByRole('switch',{name:'Push notifications'}),'valueChange',true);await screen.findByText(/Notification permission was denied/);expect(mockAccount.mock.calls.some(([query])=>query.operation==='saveProfile')).toBe(false);expect(screen.getByRole('switch',{name:'Push notifications'}).props.value).toBe(false);
});
it('follows OS changes only in System and preserves guest choice on remount',async()=>{
 const system=jest.spyOn(Native,'useColorScheme').mockReturnValue('light');function ThemeProbe(){const {theme,appearance,setAppearance}=usePreview();return <><Text>{`${appearance}:${theme}`}</Text><Pressable accessibilityRole="button" accessibilityLabel="System choice" onPress={()=>setAppearance('system')}/><Pressable accessibilityRole="button" accessibilityLabel="Light choice" onPress={()=>setAppearance('light')}/></>;}
 let view=await render(<PreviewProvider><ThemeProbe/></PreviewProvider>);await screen.findByText('system:light');system.mockReturnValue('dark');await view.rerender(<PreviewProvider><ThemeProbe/></PreviewProvider>);await screen.findByText('system:dark');await userEvent.setup().press(screen.getByRole('button',{name:'Light choice'}));system.mockReturnValue('light');await view.rerender(<PreviewProvider><ThemeProbe/></PreviewProvider>);system.mockReturnValue('dark');await view.rerender(<PreviewProvider><ThemeProbe/></PreviewProvider>);expect(screen.getByText('light:light')).toBeTruthy();await waitFor(()=>expect(mockStorage.get('rantelio.preferences.v1.guest')).toContain('light'));await view.unmount();view=await render(<PreviewProvider><ThemeProbe/></PreviewProvider>);await screen.findByText('light:light');await view.unmount();
});
it('ignores a previous account profile after binding another actor',async()=>{
 let release!:(value:AccountProfile)=>void;const storage={getItem:async(key:string)=>mockStorage.get(key)??null,setItem:async(key:string,value:string)=>{mockStorage.set(key,value);},removeItem:async()=>{}},load=jest.fn().mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;})).mockResolvedValue({...profile,preferences:{...profile.preferences,appearance:'dark'}}),store=new NativePreferences(storage,{load,save:async()=>{}});
 store.bind('first');await waitFor(()=>expect(load).toHaveBeenCalledTimes(1));store.bind('second');await waitFor(()=>expect(store.getSnapshot().status).toBe('saved'));release(profile as AccountProfile);await act(async()=>{});expect(store.getSnapshot().actor).toBe('second');expect(store.getSnapshot().appearance).toBe('dark');store.dispose();
});
it('does not claim guest persistence when local storage silently drops a write, and retry verifies it',async()=>{
 const records=new Map<string,string>();let drop=true;const store=new NativePreferences({getItem:async key=>records.get(key)??null,setItem:async(key,value)=>{if(!drop)records.set(key,value);},removeItem:async()=>{}},{load:async()=>profile as AccountProfile,save:async()=>{}});
 store.bind(null);await waitFor(()=>expect(store.getSnapshot().status).toBe('offline'));store.change({appearance:'dark'});await waitFor(()=>expect(store.getSnapshot().status).toBe('offline'));expect(store.getSnapshot().appearance).toBe('dark');drop=false;await store.retry();expect(store.getSnapshot().status).toBe('saved');expect(records.get('rantelio.preferences.v1.guest')).toContain('dark');store.dispose();
});
it('refreshes preferences silently on foreground instead of reporting an unrelated save',async()=>{
 const notices:string[]=[],unsubscribe=subscribeNotifications(e=>notices.push(e.code));const records=new Map<string,string>();
 const store=new NativePreferences({getItem:async key=>records.get(key)??null,setItem:async(key,value)=>{records.set(key,value);},removeItem:async()=>{}},{load:async()=>profile as AccountProfile,save:async()=>{}});
 try{store.bind(mockActor);await waitFor(()=>expect(store.getSnapshot().status).toBe('saved'));await store.refresh();expect(notices).not.toContain('preferencesSaved');}finally{store.dispose();unsubscribe();}
});
