import {Text} from 'react-native';
import {renderRouter} from 'expo-router/testing-library';
import {screen,userEvent,waitFor} from '@testing-library/react-native';
import {WorkspaceProfessional,WorkspaceTeam} from './features/workspace-team';
import {WorkspaceMore,WorkspaceReviews,WorkspaceInsights} from './features/workspace-more';
import {PreviewProvider} from './lib/preview-context';
const mockActor='10000000-0000-4000-8000-000000000003',mockBusiness='30000000-0000-4000-8000-000000000099',mockPerson='60000000-0000-4000-8000-000000000099',mockService='50000000-0000-4000-8000-000000000099',mockLocation='40000000-0000-4000-8000-000000000099';
let mockRole='owner';const mockSave=jest.fn(),mockRefresh=jest.fn();
const mockAccount=jest.fn();
const mockRpc=jest.fn();
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),customerAccount:(...args:unknown[])=>mockAccount(...args)}));
jest.mock('./features/workspace-context',()=>({useBusinessWorkspace:()=>({actor:mockActor,businessId:mockBusiness,role:mockRole,name:'Fictional workspace',snapshot:null,refresh:mockRefresh,save:mockSave,workspace:{services:[{id:mockService,name:'Fictional haircut',active:true,duration_minutes:30,price_cents:1500}],staff:[{id:mockPerson,public_name:'Fictional Maria',active:true,user_id:null}],locations:[{id:mockLocation,address:'1 Fictional Road',active:true}],staffServices:[],staffLocations:[{staff_id:mockPerson,location_id:mockLocation}],members:[]}})}));
jest.mock('./lib/auth-client',()=>({authClient:{rpc:(...args:unknown[])=>mockRpc(...args)}}));
jest.mock('./lib/booking-client',()=>({bookingStorage:{setItem:async()=>{},getItem:async()=>null}}));
beforeEach(()=>{mockRole='owner';mockSave.mockReset().mockResolvedValue({workspace:{staff:[]}});mockAccount.mockReset();});
const professional=()=>renderRouter({'workspace/[businessId]/professional/[id]':()=> <PreviewProvider><WorkspaceProfessional/></PreviewProvider>,'workspace/[businessId]/team':()=> <PreviewProvider><WorkspaceTeam/></PreviewProvider>},{initialUrl:`/workspace/${mockBusiness}/professional/${mockPerson}`});
it('saves exact professional service/location assignments through the protected shared operation',async()=>{
 await professional();await userEvent.setup().press(screen.getByRole('radio',{name:/Fictional haircut/}));await userEvent.setup().press(screen.getByRole('button',{name:'Save changes'}));
 await waitFor(()=>expect(mockSave).toHaveBeenCalledWith('staff',mockPerson,expect.objectContaining({serviceIds:[mockService],locationIds:[mockLocation],userId:null,publicName:'Fictional Maria',active:true})));
 expect(await screen.findByText('Saved and confirmed')).toBeTruthy();expect(screen).toHavePathname(`/workspace/${mockBusiness}/team`);
});
it('preserves the entered professional name and assignments on a failed save',async()=>{
 mockSave.mockRejectedValue(Error('network'));await professional();await userEvent.setup().clear(screen.getByLabelText('Professional name'));await userEvent.setup().type(screen.getByLabelText('Professional name'),'Retained name');await userEvent.setup().press(screen.getByRole('button',{name:'Save changes'}));
 expect(await screen.findByText(/Your entries are preserved/)).toBeTruthy();expect(screen.getByLabelText('Professional name').props.value).toBe('Retained name');
});
it('does not expose professional mutation controls to staff',async()=>{
 mockRole='staff';await professional();expect(await screen.findByText(/read-only for your role/)).toBeTruthy();expect(screen.queryByRole('button',{name:'Save changes'})).toBeNull();expect(mockSave).not.toHaveBeenCalled();
});
it('navigates from More to native business profile instead of an external dashboard',async()=>{
 await renderRouter({'workspace/[businessId]/more':()=> <PreviewProvider><WorkspaceMore/></PreviewProvider>,'workspace/[businessId]/edit/[section]':()=> <Text>Native profile editor</Text>},{initialUrl:`/workspace/${mockBusiness}/more`});
 await userEvent.setup().press(screen.getByRole('link',{name:'Business profile'}));expect(await screen.findByText('Native profile editor')).toBeTruthy();
});
it('retains a review response when authoritative readback does not confirm the save, then retries',async()=>{
 let response='',persist=false;
 mockAccount.mockImplementation(async(_client,command)=>{
  if(command.operation==='respond'){if(persist)response=command.body;return {accepted:true};}
  return {reviews:[{id:mockPerson,rating:5,body:'Fictional review',status:'published',response}],nextOffset:null};
 });
 await renderRouter({'workspace/[businessId]/reviews':()=> <PreviewProvider><WorkspaceReviews/></PreviewProvider>},{initialUrl:`/workspace/${mockBusiness}/reviews`});
 const user=userEvent.setup();await user.press(await screen.findByRole('button',{name:'Respond'}));await user.type(screen.getByLabelText('Response'),'Retained response');await user.press(screen.getByRole('button',{name:'Save changes'}));
 expect(await screen.findByText(/Your entries are preserved/)).toBeTruthy();expect(screen.getByLabelText('Response').props.value).toBe('Retained response');
 persist=true;await user.press(screen.getByRole('button',{name:'Save changes'}));await waitFor(()=>expect(screen.queryByLabelText('Response')).toBeNull());expect(await screen.findByText('Retained response')).toBeTruthy();
});
it('applies native analytics location and professional filters to the protected tenant query',async()=>{
 const metrics={from:'2026-12-01',until:'2026-12-30',summary:{total:0,confirmed:0,completed:0,cancelled:0,noShow:0,bookedValueCents:0,completedValueCents:0,cancellationRate:null,noShowRate:null},repeatCustomers:0,customers:0,repeatCustomerRate:null,utilization:{rate:null,availableMinutes:null,occupiedMinutes:null,reason:'historical_schedule_unavailable'},trends:[],services:[],staff:[],locations:[]};
 mockRpc.mockReset().mockImplementation(()=>({abortSignal:async()=>({data:metrics,error:null})}));
 await renderRouter({'workspace/[businessId]/insights':()=> <PreviewProvider><WorkspaceInsights/></PreviewProvider>},{initialUrl:`/workspace/${mockBusiness}/insights`});
 const user=userEvent.setup();await user.press(await screen.findByRole('button',{name:'1 Fictional Road'}));await user.press(screen.getByRole('button',{name:'Fictional Maria'}));
 await waitFor(()=>expect(mockRpc).toHaveBeenLastCalledWith('business_insights',{payload:expect.objectContaining({operation:'metrics',businessId:mockBusiness,expectedActorId:mockActor,locationId:mockLocation,staffId:mockPerson})}));
 expect(await screen.findByText('Historical occupancy is unavailable for this period.')).toBeTruthy();expect(screen.getByText('Repeat customer rate: —')).toBeTruthy();
});
