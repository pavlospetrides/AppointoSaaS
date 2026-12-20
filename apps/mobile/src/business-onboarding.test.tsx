import {act,fireEvent,screen,userEvent,waitFor} from '@testing-library/react-native';
import {renderRouter} from 'expo-router/testing-library';
import {Text} from 'react-native';
import {listPlatformCategories,loadOnboarding,saveOnboardingOperation,getBusinessSetupPreferences,saveBusinessSetupPreferences,OnboardingRpcError} from '@rantelio/api-client';
import type {OnboardingSnapshot} from '@rantelio/contracts';
import {detectBusinessLocation} from './features/setup-location';
import {defaultCardStyle} from '@rantelio/contracts';
import {OnboardingScreen} from './features/business-onboarding';
import {PreviewProvider} from './lib/preview-context';
import {fixtureBusiness} from '../../../tests/e2e/customer-booking-fixture';

let mockAuthLoading=false,mockHasAccess=true,mockOwner=true;
const mockAuthListeners=new Set<()=>void>();
const mockActor='10000000-0000-4000-8000-000000000003';
const mockRpc=jest.fn(),mockGetUser=jest.fn();const mockStorage=new Map<string,string>();
jest.mock('./lib/auth-client',()=>({authClient:{rpc:(...args:unknown[])=>mockRpc(...args),auth:{getUser:()=>mockGetUser(),getSession:async()=>({data:{session:null}})}}}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>{jest.requireActual('react').useSyncExternalStore((listener:()=>void)=>{mockAuthListeners.add(listener);return()=>mockAuthListeners.delete(listener);},()=>String([mockAuthLoading,mockHasAccess,mockOwner]));return {loading:mockAuthLoading,networkError:false,refresh:async()=>{},access:mockHasAccess?{profile:{id:mockActor},memberships:[{businessId:'30000000-0000-4000-8000-000000000099',role:mockOwner?'owner':'staff'}]}:null};}}));
jest.mock('./lib/booking-client',()=>({bookingRequestKey:()=> '90000000-0000-4000-8000-000000000001',bookingStorage:{getItem:async(key:string)=>mockStorage.get(key)??null,setItem:async(key:string,value:string)=>{mockStorage.set(key,value);},removeItem:async(key:string)=>{mockStorage.delete(key);}}}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),listPlatformCategories:jest.fn(),loadOnboarding:jest.fn(),saveOnboardingOperation:jest.fn(),getBusinessSetupPreferences:jest.fn(),saveBusinessSetupPreferences:jest.fn()}));
jest.mock('./features/setup-location',()=>({detectBusinessLocation:jest.fn()}));
jest.mock('./components/setup-picker',()=>({SetupPicker:({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void})=>{const RN=jest.requireActual('react-native');return <RN.TextInput accessibilityLabel={label} value={value} onChangeText={onChange}/>;}}));
const fixture:OnboardingSnapshot={business:{...fixtureBusiness,status:'draft',publicContact:{phone:'22000000',email:'',website:''}},workspace:{role:'owner',services:[],staff:[],locations:[{id:fixtureBusiness.location!.id,business_id:fixtureBusiness.id,address:'1 Fictional Road',city:'Limassol',active:true}],staffServices:[],staffLocations:[],serviceLocations:[],locationHours:[],staffHours:[],closures:[],timeOff:[],settings:null,members:[{userId:mockActor,name:'Fictional owner',role:'owner'}]},readiness:{profileReady:true,configurationReady:false,missing:['services','staff','assignments','locationHours','staffHours','settings']}};
beforeEach(()=>{mockAuthLoading=false;mockHasAccess=true;mockOwner=true;jest.clearAllMocks();mockStorage.clear();jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:null,cardStyle:defaultCardStyle});jest.mocked(saveBusinessSetupPreferences).mockResolvedValue({teamMode:'team',cardStyle:defaultCardStyle});jest.mocked(saveOnboardingOperation).mockImplementation(async(_client,input)=>{await persistScheduleFixture(input);return {id:'90000000-0000-4000-8000-000000000098'};});mockGetUser.mockResolvedValue({data:{user:{id:mockActor,email_confirmed_at:'confirmed'}},error:null});mockRpc.mockResolvedValue({data:null,error:null});jest.mocked(loadOnboarding).mockResolvedValue(fixture);jest.mocked(listPlatformCategories).mockResolvedValue([{id:fixtureBusiness.categoryId,slug:'hair',icon:'hair',displayOrder:1,legacy:false,name:{en:'Hair',el:'Μαλλιά'}}]);});
it('explains published profile moderation instead of offering a failing save form',async()=>{
 jest.mocked(loadOnboarding).mockResolvedValue({...fixture,business:{...fixture.business,status:'published'}});await render(1);
 expect(screen.queryByLabelText('Business name')).toBeNull();expect(screen.queryByRole('button',{name:/^Save$/})).toBeNull();expect(await screen.findByText(/Unpublish from the web profile editor/)).toBeTruthy();expect(mockRpc).not.toHaveBeenCalledWith('save_business_profile',expect.anything());
});
async function persistScheduleFixture(input:Parameters<typeof saveOnboardingOperation>[1]){
 if(input.action!=='schedules')return;
 const previous=await loadOnboarding(null!,fixtureBusiness.id),workspace=structuredClone(previous.workspace);
 for(const target of input.definition.targets){if(target.extendedHours&&target.staffId)workspace.scheduleAuthorizations=[...(workspace.scheduleAuthorizations??[]).filter(a=>a.staffId!==target.staffId||a.locationId!==target.locationId),{locationId:target.locationId,staffId:target.staffId,intervals:target.intervals,mode:target.extendedHours}];const rows=target.intervals.map((row,index)=>({id:`80000000-0000-4000-8000-${String(index).padStart(12,'0')}`,business_id:fixtureBusiness.id,location_id:target.locationId,weekday:row.weekday,local_start:row.start+':00',local_end:row.end+':00'}));if(target.staffId)workspace.staffHours=[...workspace.staffHours.filter(h=>h.staff_id!==target.staffId||h.location_id!==target.locationId),...rows.map(row=>({...row,staff_id:target.staffId!}))];else workspace.locationHours=[...workspace.locationHours.filter(h=>h.location_id!==target.locationId),...rows];}
 jest.mocked(loadOnboarding).mockResolvedValue({...previous,workspace,readiness:{...previous.readiness,missing:previous.readiness.missing.filter(key=>key!=='locationHours'&&key!=='staffHours')}});
}
async function render(step:number){if(step===5){const value=await loadOnboarding(null!,fixtureBusiness.id);if(!value.workspace.staff.length)jest.mocked(loadOnboarding).mockResolvedValue({...value,workspace:{...value.workspace,staff:[{id:'60000000-0000-4000-8000-000000000099',business_id:fixtureBusiness.id,public_name:'Solo owner',active:true,user_id:mockActor}],staffLocations:[{staff_id:'60000000-0000-4000-8000-000000000099',location_id:fixtureBusiness.location!.id}]}});}await renderRouter({index:()=> <PreviewProvider><OnboardingScreen/></PreviewProvider>,'business-hub':()=> <Text>Business hub destination</Text>,login:()=> <Text>Login destination</Text>},{initialUrl:`/?businessId=${fixtureBusiness.id}&step=${step}`});await screen.findByText(`Step ${step} of 7`);}

it('waits for complete initialization before exposing an editable form',async()=>{
 let finish!:(value:{teamMode:null;cardStyle:typeof defaultCardStyle})=>void;
 jest.mocked(getBusinessSetupPreferences).mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
 await renderRouter({index:()=> <PreviewProvider><OnboardingScreen/></PreviewProvider>},{initialUrl:`/?businessId=${fixtureBusiness.id}&step=2`});
 await waitFor(()=>expect(getBusinessSetupPreferences).toHaveBeenCalled());
 expect(screen.queryByLabelText('Address')).toBeNull();
 await act(async()=>finish({teamMode:null,cardStyle:defaultCardStyle}));
 await screen.findByLabelText('Address');const user=userEvent.setup();await user.clear(screen.getByLabelText('Address'));await user.type(screen.getByLabelText('Address'),'Confirmed address');
 expect(screen.getByLabelText('Address').props.value).toBe('Confirmed address');
});

it('resumes an uncertain schedule save in its original step before following a later saved step hint',async()=>{
 mockStorage.set(`rantelio.booking.v1.onboarding.${mockActor}.${fixtureBusiness.id}`,JSON.stringify({actor:mockActor,business:fixtureBusiness.id,requestId:'90000000-0000-4000-8000-000000000001',action:'schedules',id:null,definition:{targets:[{locationId:fixtureBusiness.location!.id,staffId:null,intervals:[{weekday:1,start:'09:00',end:'18:00'}]}]}}));
 await renderRouter({index:()=> <PreviewProvider><OnboardingScreen/></PreviewProvider>},{initialUrl:`/?businessId=${fixtureBusiness.id}&step=6`});
 await screen.findByRole('button',{name:'Recover pending save'});expect(screen.getByText('Step 5 of 7')).toBeTruthy();expect(saveOnboardingOperation).not.toHaveBeenCalled();
});

it('allows a founder to continue with six service fields and no technical assignments',async()=>{
 jest.mocked(saveOnboardingOperation).mockResolvedValue({id:'90000000-0000-4000-8000-000000000098'});
 await render(3);const user=userEvent.setup();await user.type(screen.getByLabelText('Service name'),'Haircut');await user.type(screen.getByLabelText('Price (€)'),'25');
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 4 of 7');
 expect(saveOnboardingOperation).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({definition:expect.objectContaining({active:true,locationIds:[fixtureBusiness.location!.id],bufferBeforeMinutes:0,bufferAfterMinutes:0})}));
});

it('persists a professional through the visible Add action instead of resetting the form',async()=>{
 await render(4);const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'I have a team'}));await user.type(screen.getByLabelText('Public professional name'),'Maria');
 await user.press(screen.getByRole('button',{name:'Add professional'}));await waitFor(()=>expect(saveOnboardingOperation).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({action:'staff',definition:expect.objectContaining({publicName:'Maria',userId:null})})));
});

it('preserves profile fields and stays on the same step after an unsuccessful save',async()=>{
 mockRpc.mockResolvedValue({data:null,error:{message:'unavailable'}});await render(1);const user=userEvent.setup();await user.clear(screen.getByLabelText('Business name'));await user.type(screen.getByLabelText('Business name'),'Changed studio');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText(/The save did not complete/);expect(screen.getByText('Step 1 of 7')).toBeTruthy();expect(screen.getByLabelText('Business name').props.value).toBe('Changed studio');
});
it('persists exact cents, duration, buffers and location while keeping uncertain creation recoverable',async()=>{
 jest.mocked(saveOnboardingOperation).mockRejectedValue(new Error('Lost response'));await render(3);const user=userEvent.setup();await user.type(screen.getByLabelText('Service name'),'Fictional haircut');await user.type(screen.getByLabelText('Price (€)'),'18,90');await user.clear(screen.getByLabelText('Duration (minutes)'));await user.type(screen.getByLabelText('Duration (minutes)'),'45');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText(/An earlier save has an uncertain response/);
 const first=jest.mocked(saveOnboardingOperation).mock.calls[0]![1];expect(first.action).toBe('service');expect(first.definition).toMatchObject({name:'Fictional haircut',priceCents:1890,durationMinutes:45,locationIds:[fixtureBusiness.location!.id]});expect([...mockStorage.keys()].filter(k=>k.includes("booking.v1.onboarding"))).toHaveLength(1);await user.press(screen.getByRole('button',{name:'Recover pending save'}));await waitFor(()=>expect(saveOnboardingOperation).toHaveBeenCalledTimes(2));expect(jest.mocked(saveOnboardingOperation).mock.calls[1]![1]).toEqual(first);expect(screen.getByText('Step 3 of 7')).toBeTruthy();
});
it('reloads and replays the actor-bound pending operation without creating a fresh request key',async()=>{
 const pending={actor:mockActor,business:fixtureBusiness.id,requestId:'90000000-0000-4000-8000-000000000099',action:'settings',id:null,definition:{leadMinutes:60,horizonDays:60,cancellationCutoffMinutes:1440,slotStepMinutes:15}};mockStorage.set(`rantelio.booking.v1.onboarding.${mockActor}.${fixtureBusiness.id}`,JSON.stringify(pending));jest.mocked(saveOnboardingOperation).mockResolvedValue({policyVersion:1});await render(6);await userEvent.setup().press(await screen.findByRole('button',{name:'Recover pending save'}));await waitFor(()=>expect([...mockStorage.keys()].filter(k=>k.includes("booking.v1.onboarding"))).toHaveLength(0));expect(saveOnboardingOperation).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({requestId:pending.requestId,expectedActorId:mockActor,action:'settings',definition:pending.definition}));
});
it('keeps multiple breaks and copies days without filling either break',async()=>{
 await render(5);const user=userEvent.setup();await user.press(screen.getAllByRole('button',{name:'Working day'})[0]!);
 await user.clear(screen.getByLabelText('Monday Finish working'));await user.type(screen.getByLabelText('Monday Finish working'),'19:00');
 await user.press(screen.getAllByRole('button',{name:'Add a break'})[0]!);await user.clear(screen.getByLabelText('Monday Break start 1'));await user.type(screen.getByLabelText('Monday Break start 1'),'12:00');await user.clear(screen.getByLabelText('Monday Break finish 1'));await user.type(screen.getByLabelText('Monday Break finish 1'),'13:00');
 await user.press(screen.getByRole('button',{name:'Add another break'}));await user.clear(screen.getByLabelText('Monday Break start 2'));await user.type(screen.getByLabelText('Monday Break start 2'),'15:00');await user.clear(screen.getByLabelText('Monday Break finish 2'));await user.type(screen.getByLabelText('Monday Break finish 2'),'16:00');
 await user.press(screen.getByRole('button',{name:'Copy Monday'}));await user.press(screen.getByRole('button',{name:'Tuesday'}));await user.press(screen.getByRole('button',{name:'Copy to selected days'}));await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
 expect(saveOnboardingOperation).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({action:'schedules',definition:{targets:[{locationId:fixtureBusiness.location!.id,staffId:null,intervals:[{weekday:1,start:'09:00',end:'12:00'},{weekday:1,start:'13:00',end:'15:00'},{weekday:1,start:'16:00',end:'19:00'},{weekday:2,start:'09:00',end:'12:00'},{weekday:2,start:'13:00',end:'15:00'},{weekday:2,start:'16:00',end:'19:00'}]},{locationId:fixtureBusiness.location!.id,staffId:'60000000-0000-4000-8000-000000000099',intervals:[{weekday:1,start:'09:00',end:'12:00'},{weekday:1,start:'13:00',end:'15:00'},{weekday:1,start:'16:00',end:'19:00'},{weekday:2,start:'09:00',end:'12:00'},{weekday:2,start:'13:00',end:'15:00'},{weekday:2,start:'16:00',end:'19:00'}]}]}}));
});
it('copies a staff schedule explicitly and saves both visible and hidden edited targets atomically',async()=>{
 const staffId='60000000-0000-4000-8000-000000000099';jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'team',cardStyle:defaultCardStyle});jest.mocked(loadOnboarding).mockResolvedValue({...fixture,workspace:{...fixture.workspace,staff:[{id:staffId,business_id:fixtureBusiness.id,public_name:'Fictional professional',active:true}],staffLocations:[{staff_id:staffId,location_id:fixtureBusiness.location!.id}],locationHours:[{id:'80000000-0000-4000-8000-000000000001',business_id:fixtureBusiness.id,location_id:fixtureBusiness.location!.id,weekday:1,local_start:'09:00:00',local_end:'18:00:00'}]}});
 await render(5);const user=userEvent.setup();await user.clear(screen.getByLabelText('Monday Finish working'));await user.type(screen.getByLabelText('Monday Finish working'),'19:00');await user.press(screen.getAllByRole('button',{name:'Fictional professional'})[0]!);expect(screen.queryByLabelText('Monday Start working')).toBeNull();await user.press(screen.getByRole('button',{name:'Copy business opening hours'}));await user.clear(screen.getByLabelText('Monday Start working'));await user.type(screen.getByLabelText('Monday Start working'),'10:00');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
 expect(saveOnboardingOperation).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({action:'schedules',definition:{targets:[{locationId:fixtureBusiness.location!.id,staffId:null,intervals:[{weekday:1,start:'09:00',end:'19:00'}]},{locationId:fixtureBusiness.location!.id,staffId,intervals:[{weekday:1,start:'10:00',end:'19:00'}]}]}}));
});
it('preserves an unreadable recovery record and prevents a fresh create',async()=>{
 mockStorage.set(`rantelio.booking.v1.onboarding.${mockActor}.${fixtureBusiness.id}`,'{broken');await render(3);await screen.findByText(/The saved recovery record could not be read/);expect(screen.getByRole('button',{name:'Save & continue'}).props.accessibilityState.disabled).toBe(true);expect(mockStorage.get(`rantelio.booking.v1.onboarding.${mockActor}.${fixtureBusiness.id}`)).toBe('{broken');expect(saveOnboardingOperation).not.toHaveBeenCalled();
});

it('requests location only after selection and saves genuine detected coordinates with corrected fields',async()=>{
 jest.mocked(detectBusinessLocation).mockResolvedValue({address:'Detected road 12',city:'Limassol',district:'Limassol',latitude:34.7,longitude:33.1,timezone:'Europe/Nicosia'});
 await render(2);expect(detectBusinessLocation).not.toHaveBeenCalled();const user=userEvent.setup();expect(screen.queryByLabelText('Latitude (optional)')).toBeNull();
 await user.press(screen.getByRole('button',{name:'Use my current location'}));await waitFor(()=>expect(screen.getByLabelText('Address').props.value).toBe('Detected road 12'));
 await user.clear(screen.getByLabelText('Address'));await user.type(screen.getByLabelText('Address'),'Corrected road 14');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 3 of 7');
 expect(mockRpc).toHaveBeenCalledWith('save_business_profile',expect.objectContaining({profile:expect.objectContaining({location:expect.objectContaining({address:'Corrected road 14',city:'Limassol',district:'Limassol',latitude:34.7,longitude:33.1})})}));
});

it('preserves manual completion after location permission is denied',async()=>{
 jest.mocked(detectBusinessLocation).mockRejectedValue(Error('LOCATION_DENIED'));await render(2);const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Use my current location'}));await screen.findByText(/Location is unavailable or permission was denied/);await user.press(screen.getByRole('button',{name:'Enter address manually'}));await user.clear(screen.getByLabelText('Address'));await user.type(screen.getByLabelText('Address'),'Manual business road');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 3 of 7');expect(mockRpc).toHaveBeenCalledWith('save_business_profile',expect.objectContaining({profile:expect.objectContaining({location:expect.objectContaining({address:'Manual business road',latitude:null,longitude:null})})}));
});

it('shows added services immediately and continues without creating the saved service again',async()=>{
 let saved:OnboardingSnapshot=JSON.parse(JSON.stringify(fixture));jest.mocked(loadOnboarding).mockImplementation(async()=>saved);
 jest.mocked(saveOnboardingOperation).mockImplementation(async(_client,input)=>{if(input.action!=='service')throw Error('Unexpected mutation');const d=input.definition,id='50000000-0000-4000-8000-000000000098';saved={...saved,workspace:{...saved.workspace,services:[{id,business_id:fixtureBusiness.id,name:d.name,description:d.description,category_id:d.categoryId,price_cents:d.priceCents,duration_minutes:d.durationMinutes,buffer_before_minutes:d.bufferBeforeMinutes,buffer_after_minutes:d.bufferAfterMinutes,active:d.active}],serviceLocations:d.locationIds.map(location_id=>({service_id:id,location_id}))}};return {id};});
 await render(3);const user=userEvent.setup();await user.type(screen.getByLabelText('Service name'),'Saved haircut');await user.type(screen.getByLabelText('Price (€)'),'25');await user.press(screen.getByRole('button',{name:'Add service'}));await screen.findByText('Saved haircut');expect(screen.queryByLabelText('Service name')).toBeNull();await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 4 of 7');expect(saveOnboardingOperation).toHaveBeenCalledTimes(1);
});

it('reconstructs the saved solo professional without duplicate creation on continue',async()=>{
 const id='60000000-0000-4000-8000-000000000099';jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'solo',cardStyle:defaultCardStyle});jest.mocked(loadOnboarding).mockResolvedValue({...fixture,workspace:{...fixture.workspace,staff:[{id,business_id:fixtureBusiness.id,public_name:'Existing solo professional',active:true,user_id:mockActor}],staffLocations:[{staff_id:id,location_id:fixtureBusiness.location!.id}],staffServices:[{staff_id:id,service_id:'50000000-0000-4000-8000-000000000099'}]}});
 await render(4);await userEvent.setup().press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 5 of 7');expect(saveOnboardingOperation).not.toHaveBeenCalled();
});

it.each(['service','staff'] as const)('settles an uncertain %s retry without leaving a form that creates another record',async action=>{
 let saved=structuredClone(fixture),calls=0;const id='50000000-0000-4000-8000-000000000098',location=fixtureBusiness.location!.id;
 jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'team',cardStyle:defaultCardStyle});
 jest.mocked(loadOnboarding).mockImplementation(async()=>saved);
 jest.mocked(saveOnboardingOperation).mockImplementation(async(_client,input)=>{
  if(input.action!==action)throw Error('Unexpected mutation');calls++;
  if(input.action==='service')saved={...saved,workspace:{...saved.workspace,services:[{id,business_id:fixtureBusiness.id,name:input.definition.name,description:'',category_id:fixtureBusiness.categoryId,price_cents:2500,duration_minutes:30,buffer_before_minutes:0,buffer_after_minutes:0,active:true}],serviceLocations:[{service_id:id,location_id:location}]}};
  if(input.action==='staff')saved={...saved,workspace:{...saved.workspace,staff:[{id,business_id:fixtureBusiness.id,public_name:input.definition.publicName,active:true}],staffServices:[{staff_id:id,service_id:'50000000-0000-4000-8000-000000000099'}],staffLocations:[{staff_id:id,location_id:location}]}};
  if(calls===1)throw Error('Committed response lost');return {id};
 });
 await render(action==='service'?3:4);const user=userEvent.setup(),field=action==='service'?'Service name':'Public professional name';await user.type(screen.getByLabelText(field),'Saved after retry');if(action==='service')await user.type(screen.getByLabelText('Price (€)'),'25');
 await user.press(screen.getByRole('button',{name:action==='service'?'Add service':'Add professional'}));await screen.findByRole('button',{name:'Recover pending save'});await user.press(screen.getByRole('button',{name:'Recover pending save'}));await screen.findByText('Saved after retry');
 await waitFor(()=>expect(screen.queryByLabelText(field)).toBeNull());await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText(`Step ${action==='service'?4:5} of 7`);expect(saveOnboardingOperation).toHaveBeenCalledTimes(2);
});

it('keeps review readable and optional logo/card actions separate from submission',async()=>{
 await render(7);expect(await screen.findByText('Business logo (optional)')).toBeTruthy();expect(screen.getByText('My Rantelio Card')).toBeTruthy();expect(screen.queryByText(fixtureBusiness.id)).toBeNull();expect(screen.getAllByRole('button',{name:'Edit'}).length).toBeGreaterThanOrEqual(6);expect(screen.getByRole('button',{name:'Submit for approval'}).props.accessibilityState.disabled).toBe(true);
});

it('keeps schedule save and Continue alive when the same authenticated session revalidates',async()=>{
 let finish!:(value:{id:string})=>void;
 jest.mocked(saveOnboardingOperation).mockImplementation((_client,input)=>new Promise(resolve=>{finish=value=>{void persistScheduleFixture(input).then(()=>resolve(value));};}));
 await render(5);const user=userEvent.setup();await user.press(screen.getAllByRole('button',{name:'Working day'})[0]!);
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await waitFor(()=>expect(saveOnboardingOperation).toHaveBeenCalledTimes(1));
 await act(async()=>{mockAuthLoading=true;mockAuthListeners.forEach(listener=>listener());});
 await act(async()=>finish({id:'90000000-0000-4000-8000-000000000098'}));
 await act(async()=>{mockAuthLoading=false;mockAuthListeners.forEach(listener=>listener());});
 await screen.findByText('Step 6 of 7');expect(saveOnboardingOperation).toHaveBeenCalledTimes(1);
});
it.each(['signout','membership revoked'])('discards late Continue after %s during a schedule save',async reason=>{
 let finish!:(value:{id:string})=>void;
 jest.mocked(saveOnboardingOperation).mockImplementation((_client,input)=>new Promise(resolve=>{finish=value=>{void persistScheduleFixture(input).then(()=>resolve(value));};}));
 await render(5);const user=userEvent.setup();await user.press(screen.getAllByRole('button',{name:'Working day'})[0]!);
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await waitFor(()=>expect(saveOnboardingOperation).toHaveBeenCalledTimes(1));
 await act(async()=>{if(reason==='signout')mockHasAccess=false;else mockOwner=false;mockAuthListeners.forEach(listener=>listener());});
 if(reason==='signout')await screen.findByText('Login destination');else await screen.findByText('Your role can use the existing web management tools. Owner setup is restricted to owners.');
 await act(async()=>finish({id:'90000000-0000-4000-8000-000000000098'}));
 expect(screen.queryByText('Step 6 of 7')).toBeNull();
});
it('does not announce Saved or advance when a successful transport response has no matching persisted hours',async()=>{
 jest.mocked(saveOnboardingOperation).mockResolvedValue({id:'90000000-0000-4000-8000-000000000098'});
 await render(5);const user=userEvent.setup();await user.press(screen.getAllByRole('button',{name:'Working day'})[0]!);await user.press(screen.getByRole('button',{name:'Save & continue'}));
 await screen.findByRole('button',{name:'Recover pending save'});expect(screen.getByText('Step 5 of 7')).toBeTruthy();expect(screen.queryByText('Saved')).toBeNull();expect(screen.getByLabelText('Monday Start working').props.value).toBe('09:00');
});

it('returns from Step6 to authoritative staff hours and can continue again without another batch',async()=>{
 await render(5);const user=userEvent.setup();await user.press(screen.getAllByRole('button',{name:'Working day'})[0]!);await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');await user.press(screen.getByRole('button',{name:'Back'}));await screen.findByText('Step 5 of 7');expect(screen.getByLabelText('Monday Start working').props.value).toBe('09:00');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');expect(saveOnboardingOperation).toHaveBeenCalledTimes(1);
});

it('allows Save & exit to persist partial hours while Continue requires every professional',async()=>{
 jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'team',cardStyle:defaultCardStyle});
 await render(5);const user=userEvent.setup();await user.press(screen.getAllByRole('button',{name:'Working day'})[0]!);await user.press(screen.getByRole('button',{name:'Save & exit'}));await screen.findByText('Business hub destination');
 const persisted=await loadOnboarding(null!,fixtureBusiness.id);expect(persisted.workspace.locationHours).toHaveLength(1);expect(persisted.workspace.staffHours).toHaveLength(0);
});

it('finishes the original Continue automatically after recovering an uncertain schedule save',async()=>{
 let calls=0;
 jest.mocked(saveOnboardingOperation).mockImplementation(async(_client,input)=>{await persistScheduleFixture(input);if(++calls===1)throw Error('Network response lost');return {saved:2};});
 await render(5);const user=userEvent.setup();await user.press(screen.getAllByRole('button',{name:'Working day'})[0]!);
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText(/Network response lost/);expect(screen.queryByText('Saving…')).toBeNull();await user.press(await screen.findByRole('button',{name:'Recover pending save'}));
 await screen.findByText('Step 6 of 7');expect(screen.queryByText('Step 7 of 7')).toBeNull();
});

it('shows the precise rejected RPC and leaves the draft editable for a successful retry',async()=>{
 jest.mocked(saveOnboardingOperation).mockRejectedValueOnce(new OnboardingRpcError('RESERVATION_CONFLICT','22023','Maria: Monday 09:00–18:00 conflicts with a confirmed appointment.','Adjust these hours or manage the appointment first.'));
 await render(5);const user=userEvent.setup();await user.press(screen.getAllByRole('button',{name:'Working day'})[0]!);
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText(/Maria: Monday.*confirmed appointment.*Adjust these hours/);
 expect(screen.getByText('Step 5 of 7')).toBeTruthy();expect(screen.getByLabelText('Monday Finish working').props.value).toBe('18:00');expect(screen.queryByRole('button',{name:'Recover pending save'})).toBeNull();
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
});

it('restores entered hours from a pending schedule and preserves them after a definitive recovery rejection',async()=>{
 const locationId=fixtureBusiness.location!.id,intervals=[{weekday:1,start:'10:00',end:'16:00'}];
 mockStorage.set(`rantelio.booking.v1.onboarding.${mockActor}.${fixtureBusiness.id}`,JSON.stringify({actor:mockActor,business:fixtureBusiness.id,requestId:'90000000-0000-4000-8000-000000000001',action:'schedules',id:null,definition:{targets:[{locationId,staffId:null,intervals},{locationId,staffId:'60000000-0000-4000-8000-000000000099',intervals}]},continueTo:6}));
 jest.mocked(saveOnboardingOperation).mockRejectedValueOnce(new OnboardingRpcError('RESERVATION_CONFLICT','22023','Monday conflicts with a confirmed appointment.','Adjust the saved draft.'));
 await render(5);expect(screen.getByLabelText('Monday Start working').props.value).toBe('10:00');await userEvent.setup().press(screen.getByRole('button',{name:'Recover pending save'}));
 await screen.findByText(/Monday conflicts.*Adjust the saved draft/);expect(screen.getByLabelText('Monday Start working').props.value).toBe('10:00');expect(screen.getByLabelText('Monday Finish working').props.value).toBe('16:00');expect(screen.queryByRole('button',{name:'Recover pending save'})).toBeNull();
});

it('continues with a valid owner-approved schedule-only closed day while retaining publication readiness warnings',async()=>{
 const staffId='60000000-0000-4000-8000-000000000099',locationId=fixtureBusiness.location!.id;
 jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'team',cardStyle:defaultCardStyle});
 jest.mocked(loadOnboarding).mockResolvedValue({...fixture,workspace:{...fixture.workspace,staff:[{id:staffId,business_id:fixtureBusiness.id,public_name:'Giorgos',active:true}],staffLocations:[{staff_id:staffId,location_id:locationId}],locationHours:[{id:'80000000-0000-4000-8000-000000000001',business_id:fixtureBusiness.id,location_id:locationId,weekday:1,local_start:'09:00:00',local_end:'17:00:00'}],staffHours:[{id:'80000000-0000-4000-8000-000000000002',business_id:fixtureBusiness.id,location_id:locationId,staff_id:staffId,weekday:0,local_start:'10:00:00',local_end:'14:00:00'}],scheduleAuthorizations:[{locationId,staffId,mode:'schedule-only',intervals:[{weekday:0,start:'10:00',end:'14:00'}]}]},readiness:{profileReady:true,configurationReady:false,missing:['staffHours','settings']}});
 await render(5);await userEvent.setup().press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
 expect((await loadOnboarding(null!,fixtureBusiness.id)).readiness.configurationReady).toBe(false);expect(saveOnboardingOperation).not.toHaveBeenCalled();
});

it('requires exact owner approval before saving three independent professional schedules and continues once',async()=>{
 const location=fixtureBusiness.location!.id,ids=['60000000-0000-4000-8000-000000000091','60000000-0000-4000-8000-000000000092','60000000-0000-4000-8000-000000000093'];
 jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'team',cardStyle:defaultCardStyle});
 jest.mocked(loadOnboarding).mockResolvedValue({...fixture,workspace:{...fixture.workspace,staff:ids.map((id,i)=>({id,business_id:fixtureBusiness.id,public_name:['Maria','Giorgos','Kostas'][i]!,active:true})),staffLocations:ids.map(staff_id=>({staff_id,location_id:location})),locationHours:[{id:'80000000-0000-4000-8000-000000000001',business_id:fixtureBusiness.id,location_id:location,weekday:1,local_start:'09:00:00',local_end:'17:00:00'}]}});
 await render(5);const user=userEvent.setup();
 for(const name of ['Maria','Giorgos','Kostas']){await user.press(screen.getAllByRole('button',{name})[0]!);await user.press(screen.getByRole('button',{name:'Copy business opening hours'}));if(name==='Giorgos'){await act(async()=>fireEvent.changeText(screen.getByLabelText('Monday Finish working'),'19:00'));await user.press(await screen.findByRole('button',{name:'Approve extended hours and customer booking'}));}}
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
 const saved=await loadOnboarding(null!,fixtureBusiness.id);expect(saved.workspace.staffHours).toHaveLength(3);expect(saved.workspace.staffHours.find(h=>h.staff_id===ids[1])?.local_end).toBe('19:00:00');
 await user.press(screen.getByRole('button',{name:'Back'}));await screen.findByText('Step 5 of 7');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
});
