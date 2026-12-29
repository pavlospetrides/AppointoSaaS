import {act,fireEvent,render,screen} from '@testing-library/react-native';
import {claimBookingPrint,claimManagementBookingPrint} from '@rantelio/api-client';
import type {CustomerAppointment} from '@rantelio/contracts';
import {NativeBookingConfirmation} from './features/booking-confirmation';
import {PreviewProvider} from './lib/preview-context';
const mockNavigate=jest.fn(),mockPrinter=jest.fn(()=>{throw Error('Printer rendering failed');});
jest.mock('expo-router',()=>({...jest.requireActual('expo-router'),Link:({children,href}:{children:React.ReactElement;href:string})=>jest.requireActual('react').cloneElement(children,{onPress:()=>mockNavigate(href)})}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),claimBookingPrint:jest.fn(),claimManagementBookingPrint:jest.fn()}));
jest.mock('./lib/booking-client',()=>({bookingStorage:{getItem:async()=>null,setItem:async()=>{},removeItem:async()=>{}}}));
jest.mock('./features/receipt-printer',()=>({__esModule:true,default:()=>mockPrinter()}));
const a={id:'30000000-0000-4000-8000-000000000099',businessId:'30000000-0000-4000-8000-000000000088',status:'confirmed',source:'manual',version:1,businessName:'Persisted studio',address:'12 Actual Road',city:'Limassol',reference:'persisted-reference',serviceName:'Persisted haircut',staffName:'Actual professional',staffId:'assigned-id',priceCents:1890,startsAt:'2026-12-23T10:00:00Z',endsAt:'2026-12-23T10:30:00Z'} as CustomerAppointment;
beforeEach(()=>{jest.clearAllMocks();jest.mocked(claimBookingPrint).mockResolvedValue(false);jest.mocked(claimManagementBookingPrint).mockResolvedValue(false);});
afterEach(()=>{jest.restoreAllMocks();jest.useRealTimers();});
it('keeps professional confirmation in its business calendar without client home controls',async()=>{
 await render(<PreviewProvider><NativeBookingConfirmation appointment={a} actor="actor" businessId={a.businessId} locale="en"/></PreviewProvider>);
 expect(screen.getByText(a.reference)).toBeTruthy();expect(screen.queryByRole('link',{name:'Back to Home'})).toBeNull();
 await fireEvent.press(screen.getByRole('link',{name:'Return to business calendar'}));expect(mockNavigate).toHaveBeenCalledWith(`/workspace/${a.businessId}/calendar`);
});
it('shows readable persisted details while claim storage stalls and ignores a late animation claim',async()=>{
 let finish!:(value:boolean)=>void;jest.mocked(claimManagementBookingPrint).mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));jest.useFakeTimers();
 await render(<PreviewProvider><NativeBookingConfirmation appointment={a} actor="actor" businessId={a.businessId} locale="en"/></PreviewProvider>);expect(screen.getByText(a.reference)).toBeTruthy();
 await act(async()=>{await jest.advanceTimersByTimeAsync(5001);finish(true);});expect(mockPrinter).not.toHaveBeenCalled();expect(mockNavigate).not.toHaveBeenCalled();expect(screen.getByText(a.serviceName)).toBeTruthy();
});
it('retains the readable fallback if the animated renderer throws',async()=>{
 jest.spyOn(console,'error').mockImplementation(()=>{});jest.mocked(claimBookingPrint).mockResolvedValue(true);
 await render(<PreviewProvider><NativeBookingConfirmation appointment={{...a,source:'mobile'}} actor="actor" locale="en"/></PreviewProvider>);
 expect(await screen.findByText(a.reference)).toBeTruthy();expect(screen.getByRole('link',{name:'View My Appointments'})).toBeTruthy();expect(mockNavigate).not.toHaveBeenCalled();
});
it('does not reconsume a print claim during same-session refresh and rerender',async()=>{
 const view=await render(<PreviewProvider><NativeBookingConfirmation appointment={a} actor="actor" businessId={a.businessId} locale="en"/></PreviewProvider>);
 await view.rerender(<PreviewProvider><NativeBookingConfirmation appointment={{...a}} actor="actor" businessId={a.businessId} locale="en"/></PreviewProvider>);expect(claimManagementBookingPrint).toHaveBeenCalledTimes(1);expect(mockNavigate).not.toHaveBeenCalled();
});
