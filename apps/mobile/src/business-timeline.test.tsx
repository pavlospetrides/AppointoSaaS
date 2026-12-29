import {render,screen,userEvent} from '@testing-library/react-native';
import {StyleSheet} from 'react-native';
import {palettes as mockPalettes} from '@rantelio/design-tokens';
import type {BusinessAppointment} from '@rantelio/contracts';
import {NativeBusinessTimeline} from './components/business-timeline';
let mockLocale='en',mockTheme:'light'|'dark'='light';
jest.mock('./lib/preview-context',()=>({usePreview:()=>({locale:mockLocale,colors:mockPalettes[mockTheme]})}));
const rows=[{id:'one',staffId:'maria',staffName:'Maria',customerName:'Alex',serviceName:'Haircut',startsAt:'2026-12-10T10:00:00Z',endsAt:'2026-12-10T10:30:00Z'},{id:'two',staffId:'eleni',staffName:'Eleni',customerName:'Anna',serviceName:'Color',startsAt:'2026-12-10T10:00:00Z',endsAt:'2026-12-10T11:00:00Z'}] as BusinessAppointment[];
const employees=[{id:'maria',name:'Maria'},{id:'eleni',name:'Eleni'}];
beforeEach(()=>{mockLocale='en';mockTheme='light';});
it('renders actual native controls, separate overlap lanes and complete accessible details',async()=>{
 const open=jest.fn(),create=jest.fn(),selectDate=jest.fn(),selectStaff=jest.fn();
 await render(<NativeBusinessTimeline date="2026-12-10" appointments={rows} employees={employees} staff="" selectDate={selectDate} selectStaff={selectStaff} open={open} create={create}/>);
 const first=screen.getByTestId('timeline-appointment-one'),second=screen.getByTestId('timeline-appointment-two');
 expect(StyleSheet.flatten(first.props.style).left).toBe('0%');expect(StyleSheet.flatten(second.props.style).left).toBe('50%');
 const user=userEvent.setup();await user.press(first);expect(open).toHaveBeenCalledWith('one');
 await user.press(screen.getByRole('button',{name:'Maria'}));expect(selectStaff).toHaveBeenCalledWith('maria');
 await user.press(screen.getByRole('button',{name:'Next week'}));expect(selectDate).toHaveBeenCalledWith('2026-12-17');
 await user.press(screen.getByRole('button',{name:'New booking 2026-12-10 13:00 GMT+2'}));expect(create).toHaveBeenCalledWith({date:'2026-12-10',startsAt:'2026-12-10T11:00:00.000Z',staffId:undefined});
});
it('prefills the employee and date through the add button',async()=>{
 const create=jest.fn();await render(<NativeBusinessTimeline date="2026-12-10" appointments={[rows[0]!]} employees={employees} staff="maria" selectDate={jest.fn()} selectStaff={jest.fn()} open={jest.fn()} create={create}/>);
 await userEvent.setup().press(screen.getByRole('button',{name:'New manual booking'}));expect(create).toHaveBeenCalledWith({date:'2026-12-10',staffId:'maria'});
});
it('supports Greek dark mode and omits booking actions for a read-only caller',async()=>{
 mockLocale='el';mockTheme='dark';await render(<NativeBusinessTimeline date="2026-12-10" appointments={[]} employees={employees} staff="" selectDate={jest.fn()} selectStaff={jest.fn()} open={jest.fn()}/>);
 expect(screen.getByText('Όλοι οι εργαζόμενοι')).toBeTruthy();expect(screen.getByText('Δεν υπάρχουν ραντεβού αυτή την ημέρα.')).toBeTruthy();expect(screen.queryByRole('button',{name:'Νέα κράτηση'})).toBeNull();
});
