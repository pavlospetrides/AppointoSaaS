import {SafeAreaProvider} from 'react-native-safe-area-context';
import {act,fireEvent,render as nativeRender,screen} from '@testing-library/react-native';
import {PreviewProvider} from './lib/preview-context';
import {ScheduleFields} from './features/business-onboarding-weekly';
import {onboardingCopy} from './features/business-onboarding-copy';
import type {OperationalWorkspace} from '@rantelio/contracts';
const TestProviders=({children}:{children:React.ReactNode})=><SafeAreaProvider initialMetrics={{frame:{x:0,y:0,width:390,height:844},insets:{top:44,bottom:34,left:0,right:0}}}><PreviewProvider>{children}</PreviewProvider></SafeAreaProvider>;
const render=(ui:React.ReactElement)=>nativeRender(ui,{wrapper:TestProviders});
const expand=async(day:string)=>{const button=screen.getByRole('button',{name:`Edit: ${day}`});if(!button.props.accessibilityState?.expanded)await fireEvent.press(button);};

jest.mock('./components/setup-picker',()=>({SetupPicker:({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void})=>{const RN=jest.requireActual('react-native');return <RN.TextInput accessibilityLabel={label} value={value} onChangeText={onChange}/>;}}));
const location='40000000-0000-4000-8000-000000000001',person='60000000-0000-4000-8000-000000000001',business='30000000-0000-4000-8000-000000000001';
const data:OperationalWorkspace={role:'owner',locations:[{id:location,business_id:business,address:'Test location',city:'Limassol',active:true}],services:[],staff:[{id:person,business_id:business,public_name:'Andreas',active:true}],staffLocations:[{staff_id:person,location_id:location}],staffServices:[],serviceLocations:[],locationHours:[{id:location,business_id:business,location_id:location,weekday:1,local_start:'09:00:00',local_end:'18:00:00'}],staffHours:[],closures:[],timeOff:[],settings:null,members:[]};
it('saves the latest native edit even when confirmation and Continue happen before a render',async()=>{
 const saveRef={current:async()=>{}},mutate=jest.fn().mockResolvedValue(undefined);
 await render(<ScheduleFields data={data} c={onboardingCopy.en} actor="owner" mode="team" locale="en" busy={false} saveRef={saveRef} mutate={mutate} removeException={async()=>{}} run={()=>{}}/>);
 await fireEvent.press(screen.getAllByRole('button',{name:'Andreas'})[0]!);
 await expand('Monday');await fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true);
 await act(async()=>{screen.getByLabelText('Monday Start working').props.onChangeText('10:00');await saveRef.current();});
 expect(mutate).toHaveBeenCalledWith('schedules',null,{targets:[{locationId:location,staffId:person,intervals:[{weekday:1,start:'10:00',end:'18:00'}]}]});
});

it('retains independent A and B weeks through repeated switching and saves both with one Continue',async()=>{
 const other='60000000-0000-4000-8000-000000000002',saveRef={current:async()=>{}},mutate=jest.fn().mockResolvedValue(undefined);
 const workspace={...data,staff:[...data.staff,{id:other,business_id:business,public_name:'Maria',active:true}],staffLocations:[...data.staffLocations,{staff_id:other,location_id:location}]};
 await render(<ScheduleFields data={workspace} c={onboardingCopy.en} actor="owner" mode="team" locale="en" busy={false} saveRef={saveRef} mutate={mutate} removeException={async()=>{}} run={()=>{}}/>);
 const choose=async(name:string)=>fireEvent.press(screen.getAllByRole('button',{name})[0]!);
 const edit=async(label:string,value:string)=>fireEvent.changeText(screen.getByLabelText(label),value);
 await choose('Andreas');await expand('Monday');await fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true);await edit('Monday Finish working','17:00');
 await fireEvent.press(screen.getAllByRole('button',{name:'Add a break'})[0]!);
 await fireEvent.press(screen.getByRole('button',{name:'Copy Monday'}));for(const day of ['Tuesday','Wednesday','Thursday','Friday'])await fireEvent.press(screen.getByRole('button',{name:day}));await fireEvent.press(screen.getByRole('button',{name:'Copy to selected days'}));
 await choose('Maria');await expand('Tuesday');await fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true);await edit('Tuesday Start working','10:00');await edit('Tuesday Finish working','19:00');await fireEvent.press(screen.getAllByRole('button',{name:'Add a break'})[0]!);await edit('Tuesday Break start 1','15:00');await edit('Tuesday Break finish 1','16:00');
 await fireEvent.press(screen.getByRole('button',{name:'Copy Tuesday'}));for(const day of ['Wednesday','Thursday','Friday','Saturday'])await fireEvent.press(screen.getByRole('button',{name:day}));await fireEvent.press(screen.getByRole('button',{name:'Copy to selected days'}));
 for(let i=0;i<2;i++){await choose('Andreas');await expand('Monday');expect(screen.getByLabelText('Monday Finish working').props.value).toBe('17:00');expect(screen.getByLabelText('Monday Break start 1').props.value).toBe('13:00');await choose('Maria');await expand('Tuesday');expect(screen.getByLabelText('Tuesday Start working').props.value).toBe('10:00');expect(screen.queryByLabelText('Monday Start working')).toBeNull();}
 await choose('Andreas');await fireEvent.press(screen.getByRole('button',{name:'Approve extended hours and customer booking'}));
 await choose('Maria');await fireEvent.press(screen.getByRole('button',{name:'Approve extended hours and customer booking'}));
 await act(async()=>saveRef.current());
 expect(mutate).toHaveBeenCalledTimes(1);expect(mutate).toHaveBeenCalledWith('schedules',null,{targets:[{locationId:location,staffId:person,extendedHours:'bookable',intervals:[1,2,3,4,5].flatMap(weekday=>[{weekday,start:'09:00',end:'13:00'},{weekday,start:'14:00',end:'17:00'}])},{locationId:location,staffId:other,extendedHours:'bookable',intervals:[2,3,4,5,6].flatMap(weekday=>[{weekday,start:'10:00',end:'15:00'},{weekday,start:'16:00',end:'19:00'}])}]});
 expect(screen.queryByRole('button',{name:'Save schedule'})).toBeNull();
});

it('identifies the missing professional instead of accepting business opening hours alone',async()=>{
 const saveRef={current:async()=>{}},mutate=jest.fn();await render(<ScheduleFields data={data} c={onboardingCopy.en} actor="owner" mode="team" locale="en" busy={false} saveRef={saveRef} mutate={mutate} removeException={async()=>{}} run={()=>{}}/>);
 await expect(saveRef.current()).rejects.toThrow('Andreas: No working days have been configured.');expect(mutate).not.toHaveBeenCalled();
});

it('names the professional and day for an invalid break and retains the failed draft',async()=>{
 const saveRef={current:async()=>{}},mutate=jest.fn();await render(<ScheduleFields data={data} c={onboardingCopy.en} actor="owner" mode="team" locale="en" busy={false} saveRef={saveRef} mutate={mutate} removeException={async()=>{}} run={()=>{}}/>);
 await fireEvent.press(screen.getAllByRole('button',{name:'Andreas'})[0]!);await expand('Monday');await fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true);await fireEvent.press(screen.getAllByRole('button',{name:'Add a break'})[0]!);await fireEvent.changeText(screen.getByLabelText('Monday Break finish 1'),'20:00');
 await expect(saveRef.current()).rejects.toThrow('Andreas: Monday — Every break must start and finish within working hours.');expect(screen.getByLabelText('Monday Break finish 1').props.value).toBe('20:00');expect(mutate).not.toHaveBeenCalled();
});

it('retains the week after a failed batch and saves the same entered intervals on retry',async()=>{
 const saveRef={current:async()=>{}},mutate=jest.fn().mockRejectedValueOnce(Error('offline')).mockResolvedValue(undefined);
 await render(<ScheduleFields data={data} c={onboardingCopy.en} actor="owner" mode="team" locale="en" busy={false} saveRef={saveRef} mutate={mutate} removeException={async()=>{}} run={()=>{}}/>);
 await fireEvent.press(screen.getAllByRole('button',{name:'Andreas'})[0]!);await expand('Monday');await fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true);await fireEvent.changeText(screen.getByLabelText('Monday Start working'),'10:00');
 await act(async()=>{await expect(saveRef.current()).rejects.toThrow('offline');});expect(screen.getByLabelText('Monday Start working').props.value).toBe('10:00');await act(async()=>saveRef.current());expect(mutate.mock.calls[1]).toEqual(mutate.mock.calls[0]);
});

it('keeps unsaved staff hours when a holiday save reloads the workspace',async()=>{
 const saveRef={current:async()=>{}},mutate=jest.fn().mockResolvedValue(undefined),props={data,c:onboardingCopy.en,actor:'owner',mode:'team' as const,locale:'en' as const,busy:false,saveRef,mutate,removeException:async()=>{},run:(task:()=>Promise<void>)=>{void task();}};
 const view=await render(<ScheduleFields {...props}/>);await fireEvent.press(screen.getAllByRole('button',{name:'Andreas'})[0]!);await expand('Monday');await fireEvent(screen.getByRole('switch',{name:'Working day'}),'valueChange',true);await fireEvent.changeText(screen.getByLabelText('Monday Start working'),'10:00');
 await fireEvent.press(screen.getByRole('button',{name:'+ Add holiday or time off'}));await fireEvent.press(screen.getByRole('button',{name:'Save time off'}));
 await view.rerender(<ScheduleFields {...props} data={{...data,closures:[{id:location,business_id:business,location_id:location,starts_at:'2026-12-24T22:00:00Z',ends_at:'2026-12-25T22:00:00Z',reason:'Holiday'}]}}/>);
 expect(screen.getByLabelText('Monday Start working').props.value).toBe('10:00');await act(async()=>saveRef.current());expect(mutate.mock.calls.at(-1)).toEqual(['schedules',null,{targets:[{locationId:location,staffId:person,intervals:[{weekday:1,start:'10:00',end:'18:00'}]}]}]);
});
