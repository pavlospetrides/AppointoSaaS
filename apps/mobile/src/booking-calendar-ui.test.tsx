import {render,screen,userEvent} from '@testing-library/react-native';
import {BookingCalendar} from './components/booking-calendar';
import {PreviewProvider} from './lib/preview-context';
const onDate=jest.fn(),onMonth=jest.fn(),retry=jest.fn();
const props={month:'2026-12-01',date:'2026-12-02',min:'2026-12-02',max:'2027-01-31',today:'2026-12-02',days:{'2026-12-02':'available','2026-12-06':'fully_booked','2026-12-07':'closed','2026-12-08':'unavailable'} as const,loading:false,error:false,onDate,onMonth,retry};
beforeEach(()=>jest.clearAllMocks());
it('keeps fully booked, closed, unmatched, past and unresolved dates distinct and disabled',async()=>{
 await render(<PreviewProvider><BookingCalendar {...props}/></PreviewProvider>);
 expect(screen.getByTestId('calendar-day-2026-12-02').props.accessibilityState).toMatchObject({selected:true,disabled:false});
 for(const [date,label] of [['06','Fully booked'],['07','Closed'],['08','No matching availability'],['01','Outside booking dates'],['09','Not checked yet']]){
  const day=screen.getByTestId(`calendar-day-2026-12-${date}`);expect(day).toBeDisabled();expect(day.props.accessibilityLabel).toContain(label);
  await userEvent.press(day);
 }
 expect(onDate).not.toHaveBeenCalled();
});
it('selects only confirmed available dates and bounds month controls',async()=>{
 await render(<PreviewProvider><BookingCalendar {...props}/></PreviewProvider>);
 await userEvent.press(screen.getByTestId('calendar-day-2026-12-02'));expect(onDate).toHaveBeenCalledWith('2026-12-02');
 expect(screen.getByRole('button',{name:'Previous month'})).toBeDisabled();
 await userEvent.press(screen.getByRole('button',{name:'Next month'}));expect(onMonth).toHaveBeenCalledWith('2027-01-01');
});
it('does not replace unknown states with empty availability on a failed scan and offers retry',async()=>{
 await render(<PreviewProvider><BookingCalendar {...props} days={{}} error/></PreviewProvider>);
 expect(screen.getByTestId('calendar-day-2026-12-02').props.accessibilityLabel).toContain('Not checked yet');
 await userEvent.press(screen.getByRole('button',{name:'Refresh availability'}));expect(retry).toHaveBeenCalled();
});
