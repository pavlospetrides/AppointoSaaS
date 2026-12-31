import {act,fireEvent,screen,userEvent,waitFor} from '@testing-library/react-native';
import {renderRouter} from 'expo-router/testing-library';
import {StyleSheet,Text} from 'react-native';
import {listPlatformCategories,loadOnboarding,saveOnboardingOperation,getBusinessSetupPreferences,saveBusinessSetupPreferences,OnboardingRpcError} from '@rantelio/api-client';
import type {OnboardingSnapshot} from '@rantelio/contracts';
import {detectBusinessLocation} from './features/setup-location';
import {defaultCardStyle} from '@rantelio/contracts';
import {OnboardingScreen} from './features/business-onboarding';
import {PreviewProvider} from './lib/preview-context';
import {fixtureBusiness} from '../../../tests/e2e/customer-booking-fixture';

let mockAuthLoading=false,mockHasAccess=true,mockOwner=true,mockUseSecureDraftStorage=false;const mockKeychain=new Map<string,string>(),mockDraftStorageWrites:string[]=[];
const mockAuthListeners=new Set<()=>void>();
const mockActor='10000000-0000-4000-8000-000000000003';
const mockRpc=jest.fn(),mockGetUser=jest.fn();const mockStorage=new Map<string,string>();
jest.mock('./lib/auth-client',()=>({authClient:{rpc:(...args:unknown[])=>mockRpc(...args),auth:{getUser:()=>mockGetUser(),getSession:async()=>({data:{session:null}})}}}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>{jest.requireActual('react').useSyncExternalStore((listener:()=>void)=>{mockAuthListeners.add(listener);return()=>mockAuthListeners.delete(listener);},()=>String([mockAuthLoading,mockHasAccess,mockOwner]));return {loading:mockAuthLoading,networkError:false,refresh:async()=>{},access:mockHasAccess?{profile:{id:mockActor},memberships:[{businessId:'30000000-0000-4000-8000-000000000099',role:mockOwner?'owner':'staff'}]}:null};}}));
jest.mock('./lib/booking-client',()=>{const secure=jest.requireActual('@rantelio/api-client').createSecureSessionStorage({get:async(key:string)=>mockKeychain.get(key)??null,set:async(key:string,value:string)=>{mockKeychain.set(key,value);},remove:async(key:string)=>{mockKeychain.delete(key);}},'native-draft-test',{strictBookingRecovery:true});return {bookingRequestKey:()=> '90000000-0000-4000-8000-000000000001',bookingStorage:{getItem:async(key:string)=>mockUseSecureDraftStorage?secure.getItem(key):mockStorage.get(key)??null,setItem:async(key:string,value:string)=>{if(mockUseSecureDraftStorage){mockDraftStorageWrites.push(key);await secure.setItem(key,value);}else mockStorage.set(key,value);},removeItem:async(key:string)=>{if(mockUseSecureDraftStorage)await secure.removeItem(key);else mockStorage.delete(key);}}};});
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),listPlatformCategories:jest.fn(),loadOnboarding:jest.fn(),saveOnboardingOperation:jest.fn(),getBusinessSetupPreferences:jest.fn(),saveBusinessSetupPreferences:jest.fn()}));
jest.mock('./features/setup-location',()=>({detectBusinessLocation:jest.fn()}));
jest.mock('./components/setup-picker',()=>({SetupPicker:({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void})=>{const RN=jest.requireActual('react-native');return <RN.TextInput accessibilityLabel={label} value={value} onChangeText={onChange}/>;}}));
const fixture:OnboardingSnapshot={business:{...fixtureBusiness,status:'draft',publicContact:{phone:'22000000',email:'',website:''}},workspace:{role:'owner',services:[],staff:[],locations:[{id:fixtureBusiness.location!.id,business_id:fixtureBusiness.id,address:'1 Fictional Road',city:'Limassol',active:true}],staffServices:[],staffLocations:[],serviceLocations:[],locationHours:[],staffHours:[],closures:[],timeOff:[],settings:null,members:[{userId:mockActor,name:'Fictional owner',role:'owner'}]},readiness:{profileReady:true,configurationReady:false,missing:['services','staff','assignments','locationHours','staffHours','settings']}};
beforeEach(()=>{mockUseSecureDraftStorage=false;mockKeychain.clear();mockDraftStorageWrites.length=0;mockAuthLoading=false;mockHasAccess=true;mockOwner=true;jest.clearAllMocks();mockStorage.clear();jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:null,cardStyle:defaultCardStyle});jest.mocked(saveBusinessSetupPreferences).mockResolvedValue({teamMode:'team',cardStyle:defaultCardStyle});jest.mocked(saveOnboardingOperation).mockImplementation(async(_client,input)=>{await persistScheduleFixture(input);return {id:'90000000-0000-4000-8000-000000000098'};});mockGetUser.mockResolvedValue({data:{user:{id:mockActor,email_confirmed_at:'confirmed'}},error:null});mockRpc.mockImplementation(async(name,args)=>{if(name==='save_business_profile'){const current=await loadOnboarding(null!,fixtureBusiness.id),p=args.profile;jest.mocked(loadOnboarding).mockResolvedValue({...current,business:{...current.business,name:p.name,slug:p.slug,description:p.description,categoryId:p.categoryId,publicContact:{phone:p.phone,email:p.email,website:p.website},location:p.location?{...p.location,id:current.business.location?.id??fixtureBusiness.location!.id}:null}});}return {data:null,error:null};});jest.mocked(loadOnboarding).mockResolvedValue(fixture);jest.mocked(listPlatformCategories).mockResolvedValue([{id:fixtureBusiness.categoryId,slug:'hair',icon:'hair',displayOrder:1,legacy:false,name:{en:'Hair',el:'Μαλλιά'}}]);});
it('explains published profile moderation instead of offering a failing save form',async()=>{
 jest.mocked(loadOnboarding).mockResolvedValue({...fixture,business:{...fixture.business,status:'published'}});await render(1);
 expect(screen.queryByLabelText('Business name')).toBeNull();expect(screen.queryByRole('button',{name:/^Save$/})).toBeNull();expect(await screen.findByText(/Editing depends on publication status/)).toBeTruthy();expect(screen.getByRole('link',{name:'Business workspace'})).toBeTruthy();expect(mockRpc).not.toHaveBeenCalledWith('save_business_profile',expect.anything());
});
async function persistScheduleFixture(input:Parameters<typeof saveOnboardingOperation>[1]){
 const previous=await loadOnboarding(null!,fixtureBusiness.id),workspace=structuredClone(previous.workspace);
 const id='90000000-0000-4000-8000-000000000098';
 if(input.action==='service'){const d=input.definition;workspace.services=[...workspace.services.filter(s=>s.id!==(input.id??id)),{id:input.id??id,business_id:fixtureBusiness.id,name:d.name,description:d.description,category_id:d.categoryId,price_cents:d.priceCents,duration_minutes:d.durationMinutes,buffer_before_minutes:d.bufferBeforeMinutes,buffer_after_minutes:d.bufferAfterMinutes,active:d.active}];workspace.serviceLocations=d.locationIds.map(location_id=>({service_id:input.id??id,location_id}));workspace.staffServices=d.staffIds.map(staff_id=>({service_id:input.id??id,staff_id}));}
 if(input.action==='staff'){const d=input.definition;workspace.staff=[...workspace.staff.filter(s=>s.id!==(input.id??id)),{id:input.id??id,business_id:fixtureBusiness.id,public_name:d.publicName,active:d.active,user_id:d.userId}];workspace.staffLocations=d.locationIds.map(location_id=>({staff_id:input.id??id,location_id}));workspace.staffServices=d.serviceIds.map(service_id=>({staff_id:input.id??id,service_id}));}
 if(input.action==='settings'){const d=input.definition;workspace.settings={lead_minutes:d.leadMinutes,horizon_days:d.horizonDays,cancellation_cutoff_minutes:d.cancellationCutoffMinutes,slot_step_minutes:d.slotStepMinutes,policy_version:1};}
 if(input.action==='schedules')for(const target of input.definition.targets){if(target.extendedHours&&target.staffId)workspace.scheduleAuthorizations=[...(workspace.scheduleAuthorizations??[]).filter(a=>a.staffId!==target.staffId||a.locationId!==target.locationId),{locationId:target.locationId,staffId:target.staffId,intervals:target.intervals,mode:target.extendedHours}];const rows=target.intervals.map((row,index)=>({id:`80000000-0000-4000-8000-${String(index).padStart(12,'0')}`,business_id:fixtureBusiness.id,location_id:target.locationId,weekday:row.weekday,local_start:row.start+':00',local_end:row.end+':00'}));if(target.staffId)workspace.staffHours=[...workspace.staffHours.filter(h=>h.staff_id!==target.staffId||h.location_id!==target.locationId),...rows.map(row=>({...row,staff_id:target.staffId!}))];else workspace.locationHours=[...workspace.locationHours.filter(h=>h.location_id!==target.locationId),...rows];}
 jest.mocked(loadOnboarding).mockResolvedValue({...previous,workspace,readiness:{...previous.readiness,missing:previous.readiness.missing.filter(key=>key!=='locationHours'&&key!=='staffHours')}});
}
async function render(step:number){if(step===5){const value=await loadOnboarding(null!,fixtureBusiness.id);if(!value.workspace.staff.length)jest.mocked(loadOnboarding).mockResolvedValue({...value,workspace:{...value.workspace,staff:[{id:'60000000-0000-4000-8000-000000000099',business_id:fixtureBusiness.id,public_name:'Solo owner',active:true,user_id:mockActor}],staffLocations:[{staff_id:'60000000-0000-4000-8000-000000000099',location_id:fixtureBusiness.location!.id}]}});}await renderRouter({index:()=> <PreviewProvider><OnboardingScreen/></PreviewProvider>,'business-hub':()=> <Text>Business hub destination</Text>,login:()=> <Text>Login destination</Text>},{initialUrl:`/?businessId=${fixtureBusiness.id}&step=${step}`});await screen.findByText(`Step ${step} of 7`);if(step===5)await userEvent.setup().press(screen.getByRole('button',{name:'Edit: Monday'}));}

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
 const pending={actor:mockActor,business:fixtureBusiness.id,requestId:'90000000-0000-4000-8000-000000000099',action:'settings',id:null,definition:{leadMinutes:60,horizonDays:60,cancellationCutoffMinutes:1440,slotStepMinutes:15}};mockStorage.set(`rantelio.booking.v1.onboarding.${mockActor}.${fixtureBusiness.id}`,JSON.stringify(pending));jest.mocked(saveOnboardingOperation).mockImplementation(async(_client,input)=>{await persistScheduleFixture(input);return {policyVersion:1};});await render(6);await userEvent.setup().press(await screen.findByRole('button',{name:'Recover pending save'}));await waitFor(()=>expect([...mockStorage.keys()].filter(k=>k.includes("booking.v1.onboarding"))).toHaveLength(0));expect(saveOnboardingOperation).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({requestId:pending.requestId,expectedActorId:mockActor,action:'settings',definition:pending.definition}));
});
it('keeps multiple breaks and copies days without filling either break',async()=>{
 await render(5);const user=userEvent.setup();await act(async()=>fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true));
 await user.clear(screen.getByLabelText('Monday Finish working'));await user.type(screen.getByLabelText('Monday Finish working'),'19:00');
 await user.press(screen.getAllByRole('button',{name:'Add a break'})[0]!);await user.clear(screen.getByLabelText('Monday Break start 1'));await user.type(screen.getByLabelText('Monday Break start 1'),'12:00');await user.clear(screen.getByLabelText('Monday Break finish 1'));await user.type(screen.getByLabelText('Monday Break finish 1'),'13:00');
 await user.press(screen.getByRole('button',{name:'Add another break'}));await user.clear(screen.getByLabelText('Monday Break start 2'));await user.type(screen.getByLabelText('Monday Break start 2'),'15:00');await user.clear(screen.getByLabelText('Monday Break finish 2'));await user.type(screen.getByLabelText('Monday Break finish 2'),'16:00');
 await user.press(screen.getByRole('button',{name:'Copy Monday'}));await user.press(screen.getByRole('button',{name:'Tuesday'}));await user.press(screen.getByRole('button',{name:'Copy to selected days'}));await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
 expect(saveOnboardingOperation).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({action:'schedules',definition:{targets:[{locationId:fixtureBusiness.location!.id,staffId:null,intervals:[{weekday:1,start:'09:00',end:'12:00'},{weekday:1,start:'13:00',end:'15:00'},{weekday:1,start:'16:00',end:'19:00'},{weekday:2,start:'09:00',end:'12:00'},{weekday:2,start:'13:00',end:'15:00'},{weekday:2,start:'16:00',end:'19:00'}]},{locationId:fixtureBusiness.location!.id,staffId:'60000000-0000-4000-8000-000000000099',intervals:[{weekday:1,start:'09:00',end:'12:00'},{weekday:1,start:'13:00',end:'15:00'},{weekday:1,start:'16:00',end:'19:00'},{weekday:2,start:'09:00',end:'12:00'},{weekday:2,start:'13:00',end:'15:00'},{weekday:2,start:'16:00',end:'19:00'}]}]}}));
});
it('copies a staff schedule explicitly and saves both visible and hidden edited targets atomically',async()=>{
 const staffId='60000000-0000-4000-8000-000000000099';jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'team',cardStyle:defaultCardStyle});jest.mocked(loadOnboarding).mockResolvedValue({...fixture,workspace:{...fixture.workspace,staff:[{id:staffId,business_id:fixtureBusiness.id,public_name:'Fictional professional',active:true}],staffLocations:[{staff_id:staffId,location_id:fixtureBusiness.location!.id}],locationHours:[{id:'80000000-0000-4000-8000-000000000001',business_id:fixtureBusiness.id,location_id:fixtureBusiness.location!.id,weekday:1,local_start:'09:00:00',local_end:'18:00:00'}]}});
 await render(5);const user=userEvent.setup();await user.clear(screen.getByLabelText('Monday Finish working'));await user.type(screen.getByLabelText('Monday Finish working'),'19:00');await user.press(screen.getAllByRole('button',{name:'Fictional professional'})[0]!);expect(screen.queryByLabelText('Monday Start working')).toBeNull();await user.press(screen.getByRole('button',{name:'Edit: Monday'}));await user.press(screen.getByRole('button',{name:'Copy business opening hours'}));await user.clear(screen.getByLabelText('Monday Start working'));await user.type(screen.getByLabelText('Monday Start working'),'10:00');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
 expect(saveOnboardingOperation).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({action:'schedules',definition:{targets:[{locationId:fixtureBusiness.location!.id,staffId:null,intervals:[{weekday:1,start:'09:00',end:'19:00'}]},{locationId:fixtureBusiness.location!.id,staffId,intervals:[{weekday:1,start:'10:00',end:'19:00'}]}]}}));
});
it('preserves an unreadable recovery record and prevents a fresh create',async()=>{
 mockStorage.set(`rantelio.booking.v1.onboarding.${mockActor}.${fixtureBusiness.id}`,'{broken');await render(3);await screen.findByText(/The saved recovery record could not be read/);expect(screen.getByRole('button',{name:'Save & continue'}).props.accessibilityState.disabled).toBe(true);expect(mockStorage.get(`rantelio.booking.v1.onboarding.${mockActor}.${fixtureBusiness.id}`)).toBe('{broken');expect(saveOnboardingOperation).not.toHaveBeenCalled();
});

it('requests location only after selection and saves genuine detected coordinates with corrected fields',async()=>{
 jest.mocked(detectBusinessLocation).mockResolvedValue({address:'Detected road 12',city:'Limassol',district:'Limassol',latitude:34.7123456789,longitude:33.123456789,timezone:'Europe/Nicosia'});
 await render(2);expect(detectBusinessLocation).not.toHaveBeenCalled();const user=userEvent.setup();expect(screen.queryByLabelText('Latitude (optional)')).toBeNull();
 await user.press(screen.getByRole('button',{name:'Use my current location'}));await waitFor(()=>expect(screen.getByLabelText('Address').props.value).toBe('Detected road 12'));
 await user.clear(screen.getByLabelText('Address'));await user.type(screen.getByLabelText('Address'),'Corrected road 14');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 3 of 7');
 expect(mockRpc).toHaveBeenCalledWith('save_business_profile',expect.objectContaining({profile:expect.objectContaining({location:expect.objectContaining({address:'Corrected road 14',city:'Limassol',district:'Limassol',latitude:34.712346,longitude:33.123457})})}));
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
 let saved=structuredClone(fixture),calls=0;if(action==='staff')saved.workspace.services=[{id:'50000000-0000-4000-8000-000000000099',business_id:fixtureBusiness.id,name:'Fictional assigned service',description:'',category_id:fixtureBusiness.categoryId,price_cents:2500,duration_minutes:30,buffer_before_minutes:0,buffer_after_minutes:0,active:true}];const id='50000000-0000-4000-8000-000000000098',location=fixtureBusiness.location!.id;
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
 await render(7);expect(await screen.findByText('Optional appearance')).toBeTruthy();expect(screen.getByText('My Rantelio Card')).toBeTruthy();expect(screen.queryByText(fixtureBusiness.id)).toBeNull();expect(screen.getAllByRole('button',{name:/^Edit:/}).length).toBeGreaterThanOrEqual(6);expect(screen.getByRole('button',{name:'Submit for approval'}).props.accessibilityState.disabled).toBe(true);
});
it('toggles a week without opening the day editor, then applies and continues with the latest native time',async()=>{
 await render(5);const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Apply day changes'}));
 const toggle=screen.getByRole('switch',{name:'Monday Working day'});expect(StyleSheet.flatten(toggle.props.style)).toMatchObject({alignSelf:'center'});expect(StyleSheet.flatten(toggle.props.style).transform).toBeUndefined();
 await act(async()=>fireEvent(toggle,'valueChange',true));expect(screen.queryByLabelText('Monday Finish working')).toBeNull();
 await user.press(screen.getByRole('button',{name:'Edit: Monday'}));await act(async()=>fireEvent.changeText(screen.getByLabelText('Monday Finish working'),'18:45'));
 expect(saveOnboardingOperation).not.toHaveBeenCalled();await user.press(screen.getByRole('button',{name:'Apply day changes'}));await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
 expect((await loadOnboarding(null!,fixtureBusiness.id)).workspace.staffHours[0]?.local_end).toBe('18:45:00');
});
it('defaults new team members to employees and explains an already linked owner',async()=>{
 const own={id:'60000000-0000-4000-8000-000000000091',business_id:fixtureBusiness.id,public_name:'Linked owner',active:true,user_id:mockActor};
 jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'team',cardStyle:defaultCardStyle});jest.mocked(loadOnboarding).mockResolvedValue({...fixture,workspace:{...fixture.workspace,staff:[own]}});
 await render(4);const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'+ Add professional'}));
 expect(screen.getByRole('radio',{name:'Employee / team member'}).props.accessibilityState.checked).toBe(true);
 expect(screen.getByRole('radio',{name:'Business owner (me)'}).props.accessibilityState.disabled).toBe(true);expect(screen.getByText('Owner already linked to Linked owner.')).toBeTruthy();
});

it('keeps schedule save and Continue alive when the same authenticated session revalidates',async()=>{
 let finish!:(value:{id:string})=>void;
 jest.mocked(saveOnboardingOperation).mockImplementation((_client,input)=>new Promise(resolve=>{finish=value=>{void persistScheduleFixture(input).then(()=>resolve(value));};}));
 await render(5);const user=userEvent.setup();await act(async()=>fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true));
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await waitFor(()=>expect(saveOnboardingOperation).toHaveBeenCalledTimes(1));
 await act(async()=>{mockAuthLoading=true;mockAuthListeners.forEach(listener=>listener());});
 await act(async()=>finish({id:'90000000-0000-4000-8000-000000000098'}));
 await act(async()=>{mockAuthLoading=false;mockAuthListeners.forEach(listener=>listener());});
 await screen.findByText('Step 6 of 7');expect(saveOnboardingOperation).toHaveBeenCalledTimes(1);
});
it.each(['signout','membership revoked'])('discards late Continue after %s during a schedule save',async reason=>{
 let finish!:(value:{id:string})=>void;
 jest.mocked(saveOnboardingOperation).mockImplementation((_client,input)=>new Promise(resolve=>{finish=value=>{void persistScheduleFixture(input).then(()=>resolve(value));};}));
 await render(5);const user=userEvent.setup();await act(async()=>fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true));
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await waitFor(()=>expect(saveOnboardingOperation).toHaveBeenCalledTimes(1));
 await act(async()=>{if(reason==='signout')mockHasAccess=false;else mockOwner=false;mockAuthListeners.forEach(listener=>listener());});
 if(reason==='signout')await screen.findByText('Login destination');else await screen.findByText('Your role can use the existing web management tools. Owner setup is restricted to owners.');
 await act(async()=>finish({id:'90000000-0000-4000-8000-000000000098'}));
 expect(screen.queryByText('Step 6 of 7')).toBeNull();
});
it('does not announce Saved or advance when a successful transport response has no matching persisted hours',async()=>{
 jest.mocked(saveOnboardingOperation).mockResolvedValue({id:'90000000-0000-4000-8000-000000000098'});
 await render(5);const user=userEvent.setup();await act(async()=>fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true));await user.press(screen.getByRole('button',{name:'Save & continue'}));
 await screen.findByRole('button',{name:'Recover pending save'});expect(screen.getByText('Step 5 of 7')).toBeTruthy();expect(screen.queryByText('Saved')).toBeNull();expect(screen.getByLabelText('Monday Start working').props.value).toBe('09:00');
});

it('returns from Step6 to authoritative staff hours and can continue again without another batch',async()=>{
 await render(5);const user=userEvent.setup();await act(async()=>fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true));await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');await user.press(screen.getByRole('button',{name:'Back'}));await screen.findByText('Step 5 of 7');await user.press(screen.getByRole('button',{name:'Edit: Monday'}));expect(screen.getByLabelText('Monday Start working').props.value).toBe('09:00');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');expect(saveOnboardingOperation).toHaveBeenCalledTimes(1);
});

it('allows Save & exit to persist partial hours while Continue requires every professional',async()=>{
 jest.mocked(getBusinessSetupPreferences).mockResolvedValue({teamMode:'team',cardStyle:defaultCardStyle});
 await render(5);const user=userEvent.setup();await act(async()=>fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true));await user.press(screen.getByRole('button',{name:'Save & exit'}));await screen.findByText('Business hub destination');
 const persisted=await loadOnboarding(null!,fixtureBusiness.id);expect(persisted.workspace.locationHours).toHaveLength(1);expect(persisted.workspace.staffHours).toHaveLength(0);
});

it('finishes the original Continue automatically after recovering an uncertain schedule save',async()=>{
 let calls=0;
 jest.mocked(saveOnboardingOperation).mockImplementation(async(_client,input)=>{await persistScheduleFixture(input);if(++calls===1)throw Error('Network response lost');return {saved:2};});
 await render(5);const user=userEvent.setup();await act(async()=>fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true));
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText(/Network response lost/);expect(screen.queryByText('Saving…')).toBeNull();await user.press(await screen.findByRole('button',{name:'Recover pending save'}));
 await screen.findByText('Step 6 of 7');expect(screen.queryByText('Step 7 of 7')).toBeNull();
});

it('shows the precise rejected RPC and leaves the draft editable for a successful retry',async()=>{
 jest.mocked(saveOnboardingOperation).mockRejectedValueOnce(new OnboardingRpcError('RESERVATION_CONFLICT','22023','Maria: Monday 09:00–18:00 conflicts with a confirmed appointment.','Adjust these hours or manage the appointment first.'));
 await render(5);const user=userEvent.setup();await act(async()=>fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true));
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText(/Maria: Monday.*confirmed appointment.*Adjust these hours/);
 expect(screen.getByText('Step 5 of 7')).toBeTruthy();expect(screen.getByLabelText('Monday Finish working').props.value).toBe('18:00');expect(screen.queryByRole('button',{name:'Recover pending save'})).toBeNull();
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
});

it('restores entered hours from a pending schedule and preserves them after a definitive recovery rejection',async()=>{
 const locationId=fixtureBusiness.location!.id,intervals=[{weekday:1,start:'10:00',end:'16:00'}];
 mockStorage.set(`rantelio.booking.v1.onboarding.${mockActor}.${fixtureBusiness.id}`,JSON.stringify({actor:mockActor,business:fixtureBusiness.id,requestId:'90000000-0000-4000-8000-000000000001',action:'schedules',id:null,definition:{targets:[{locationId,staffId:null,intervals},{locationId,staffId:'60000000-0000-4000-8000-000000000099',intervals}]},continueTo:6}));
 jest.mocked(saveOnboardingOperation).mockRejectedValueOnce(new OnboardingRpcError('RESERVATION_CONFLICT','22023','Monday conflicts with a confirmed appointment.','Adjust the saved draft.'));
 await render(5);expect(screen.getAllByText('10:00 — 16:00').length).toBeGreaterThan(0);await userEvent.setup().press(screen.getByRole('button',{name:'Recover pending save'}));
 await screen.findByText(/Monday conflicts.*Adjust the saved draft/);await userEvent.setup().press(screen.getByRole('button',{name:'Edit: Monday'}));expect(screen.getByLabelText('Monday Start working').props.value).toBe('10:00');expect(screen.getByLabelText('Monday Finish working').props.value).toBe('16:00');expect(screen.queryByRole('button',{name:'Recover pending save'})).toBeNull();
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
 for(const name of ['Maria','Giorgos','Kostas']){await user.press(screen.getAllByRole('button',{name})[0]!);await user.press(screen.getByRole('button',{name:'Edit: Monday'}));await user.press(screen.getByRole('button',{name:'Copy business opening hours'}));if(name==='Giorgos'){await act(async()=>fireEvent.changeText(screen.getByLabelText('Monday Finish working'),'19:00'));await user.press(await screen.findByRole('button',{name:'Approve extended hours and customer booking'}));}}
 await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
 const saved=await loadOnboarding(null!,fixtureBusiness.id);expect(saved.workspace.staffHours).toHaveLength(3);expect(saved.workspace.staffHours.find(h=>h.staff_id===ids[1])?.local_end).toBe('19:00:00');
 await user.press(screen.getByRole('button',{name:'Back'}));await screen.findByText('Step 5 of 7');await user.press(screen.getByRole('button',{name:'Save & continue'}));await screen.findByText('Step 6 of 7');
});

it('saves the latest website on the first press and confirms its normalized authoritative value',async()=>{
 await render(1);
 await act(async()=>{fireEvent.changeText(screen.getByLabelText('Website'),'example.com');fireEvent.press(screen.getByRole('button',{name:'Save & continue'}));});
 await screen.findByText('Step 2 of 7');
 expect(mockRpc).toHaveBeenCalledWith('save_business_profile',expect.objectContaining({profile:expect.objectContaining({website:'https://example.com'})}));
 expect((await loadOnboarding(null!,fixtureBusiness.id)).business.publicContact.website).toBe('https://example.com');expect(screen.queryByText('Saved')).toBeNull();
 expect(mockRpc.mock.calls.filter(([name])=>name==='save_business_profile')).toHaveLength(1);
});
it('keeps new website edits through an authoritative reload mismatch and shows the exact field',async()=>{
 mockRpc.mockResolvedValue({data:{},error:null});await render(1);const user=userEvent.setup();await user.type(screen.getByLabelText('Website'),'example.com');await user.press(screen.getByRole('button',{name:'Save & continue'}));
 await screen.findAllByText('website: the saved value could not be confirmed. Retry.');expect(screen.getByText('Step 1 of 7')).toBeTruthy();expect(screen.getByLabelText('Website').props.value).toBe('example.com');
 expect(JSON.parse(mockStorage.get(`rantelio.onboarding.editors.v1.${mockActor}.${fixtureBusiness.id}`)!).profile.website).toBe('example.com');
});
it('reports a slug collision inline and preserves the entered slug for correction',async()=>{
 mockRpc.mockResolvedValue({data:null,error:{code:'23505'}});await render(1);const user=userEvent.setup();await user.press(screen.getByRole('button',{name:'Edit business link'}));await user.clear(screen.getByLabelText('Business link name'));await user.type(screen.getByLabelText('Business link name'),'already-taken');await user.press(screen.getByRole('button',{name:'Save & continue'}));
 await screen.findAllByText('Business link name is already in use. Choose another.');expect(screen.getByLabelText('Business link name').props.value).toBe('already-taken');expect(screen.getByText('Step 1 of 7')).toBeTruthy();
});
it('restores a profile edit after navigating away and blocks submission until saved',async()=>{
 jest.mocked(loadOnboarding).mockResolvedValue({...fixture,readiness:{profileReady:true,configurationReady:true,missing:[]}});await render(1);const user=userEvent.setup();await user.type(screen.getByLabelText('Website'),'edited.example.com');await user.press(screen.getByRole('button',{name:'7: Review & submit'}));await screen.findByText('Step 7 of 7');
 expect(screen.getByRole('button',{name:'Submit for approval'}).props.accessibilityState.disabled).toBe(true);await user.press(screen.getAllByRole('button',{name:'Edit: Business information'})[0]!);await screen.findByText('Step 1 of 7');expect(screen.getByLabelText('Website').props.value).toBe('edited.example.com');
});
it('does not claim submission when the publication RPC returns success without a pending status',async()=>{
 jest.mocked(loadOnboarding).mockResolvedValue({...fixture,readiness:{profileReady:true,configurationReady:true,missing:[]}});await render(7);await userEvent.setup().press(screen.getByRole('button',{name:'Submit for approval'}));
 await screen.findByText('Submission was not confirmed. Retry.');expect(screen.queryByText('Submitted for review')).toBeNull();
});
it('confirms pending status after submission and prevents duplicate taps while the request runs',async()=>{
 jest.mocked(loadOnboarding).mockResolvedValue({...fixture,readiness:{profileReady:true,configurationReady:true,missing:[]}});
 let finish!:()=>void;mockRpc.mockImplementation(async(name)=>{if(name==='request_business_publication')await new Promise<void>(resolve=>{finish=()=>{jest.mocked(loadOnboarding).mockResolvedValue({...fixture,business:{...fixture.business,status:'pending'},readiness:{profileReady:true,configurationReady:true,missing:[]}});resolve();};});return {data:null,error:null};});
 await render(7);await act(async()=>{fireEvent.press(screen.getByRole('button',{name:'Submit for approval'}));fireEvent.press(screen.getByRole('button',{name:'Submit for approval'}));});await waitFor(()=>expect(mockRpc).toHaveBeenCalledTimes(1));await act(async()=>finish());await screen.findByText('Submitted for review');expect(mockRpc).toHaveBeenCalledTimes(1);
});

it('keeps repeated native edits writable through the real immutable-recovery storage adapter',async()=>{
 mockUseSecureDraftStorage=true;await render(1);
 await act(async()=>{for(const value of ['s','st','stu','stud','studio.example.com'])screen.getByLabelText('Website').props.onChangeText(value);});await fireEvent.press(screen.getByRole('button',{name:'Save & continue'}));
 await screen.findByText('Step 2 of 7');expect((await loadOnboarding(null!,fixtureBusiness.id)).business.publicContact.website).toBe('https://studio.example.com');
 const writes=mockDraftStorageWrites.filter(key=>key.includes('.editors.'));expect(writes.length).toBeLessThanOrEqual(4);expect(writes.length).toBeGreaterThan(0);
});
