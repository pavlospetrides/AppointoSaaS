import {AccessibilityInfo,Animated,AppState,PanResponder} from 'react-native';
import type {AppStateStatus,GestureResponderEvent,PanResponderGestureState} from 'react-native';
import {act,fireEvent,screen,waitFor,render} from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import type {CustomerAppointment} from '@rantelio/contracts';
import ReceiptPrinter from './features/receipt-printer';
import {PrinterBoundary,NativeStaticConfirmation} from './features/booking-confirmation';
import * as PrinterView from './features/receipt-printer-view';
import {PreviewProvider} from './lib/preview-context';
jest.mock('expo-router',()=>({...jest.requireActual('expo-router'),useFocusEffect:(effect:()=>void)=>jest.requireActual('react').useEffect(effect,[effect])}));
jest.mock('expo-haptics',()=>({impactAsync:jest.fn(async()=>{}),notificationAsync:jest.fn(async()=>{}),ImpactFeedbackStyle:{Light:'light',Heavy:'heavy'},NotificationFeedbackType:{Success:'success'}}));
const a={id:'30000000-0000-4000-8000-000000000099',businessName:'Persisted studio',address:'12 Actual Road',city:'Limassol',reference:'persisted-reference',serviceName:'Persisted haircut',staffName:'Actual professional',staffId:'assigned-id',priceCents:1890,startsAt:'2026-12-23T10:00:00Z',endsAt:'2026-12-23T10:30:00Z'} as CustomerAppointment;
// Layout is a native event, independent of PanResponder accepting a touch.
beforeEach(()=>jest.clearAllMocks());
const originalAppState=Object.getOwnPropertyDescriptor(AppState,'currentState')!;
const show=()=>render(<PreviewProvider><ReceiptPrinter appointment={a} locale="en"/></PreviewProvider>);
afterEach(()=>{jest.restoreAllMocks();jest.useRealTimers();Object.defineProperty(AppState,'currentState',originalAppState);});
it('shows static authoritative details without animation or haptics under reduced motion',async()=>{
 jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(true);jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(false);const animation=jest.spyOn(Animated,'timing');
 await show();await act(async()=>{screen.getByTestId('confirmation-paper').props.onLayout({nativeEvent:{layout:{height:500}}});});
 expect(await screen.findByText('Tear off confirmation')).toBeTruthy();expect(screen.getByText('No payment collected')).toBeTruthy();expect(screen.getByText('persisted-reference')).toBeTruthy();expect(animation).not.toHaveBeenCalled();expect(Haptics.impactAsync).not.toHaveBeenCalled();
});
it('stops the finite feed and pending haptics on background without replaying on foreground',async()=>{
 jest.useFakeTimers();jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(false);Object.defineProperty(AppState,'currentState',{configurable:true,value:'active'});
 const stop=jest.fn(),start=jest.fn();const animation=jest.spyOn(Animated,'timing').mockReturnValue({start,stop,reset:jest.fn()});const listeners:((state:AppStateStatus)=>void)[]=[];const removed:jest.Mock[]=[];
 jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{listeners.push(listener);const remove=jest.fn();removed.push(remove);return {remove};});
 const view=await show();await act(async()=>{screen.getByTestId('confirmation-paper').props.onLayout({nativeEvent:{layout:{height:500}}});});await act(async()=>{await Promise.resolve();});
 await waitFor(()=>expect(animation).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({duration:2300,useNativeDriver:true,isInteraction:false})));
 await act(async()=>{jest.advanceTimersByTime(600);});const before=jest.mocked(Haptics.impactAsync).mock.calls.length;
 await act(async()=>{listeners.forEach(listener=>listener('background'));jest.advanceTimersByTime(5000);listeners.forEach(listener=>listener('active'));});
 expect(Haptics.impactAsync).toHaveBeenCalledTimes(before);expect(stop).toHaveBeenCalled();expect(animation).toHaveBeenCalledTimes(1);await view.unmount();expect(removed.every(remove=>remove.mock.calls.length>0)).toBe(true);
});
it('finishes once with success feedback and tears once with a finite stronger impact',async()=>{
 jest.useFakeTimers();jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(false);Object.defineProperty(AppState,'currentState',{configurable:true,value:'active'});
 const callbacks:(((value:{finished:boolean})=>void)|undefined)[]=[];
 jest.spyOn(Animated,'timing').mockImplementation(()=>({start:callback=>{callbacks.push(callback);},stop:jest.fn(),reset:jest.fn()}));
 const view=await show();await act(async()=>{screen.getByTestId('confirmation-paper').props.onLayout({nativeEvent:{layout:{height:500}}});});await act(async()=>{await Promise.resolve();});
 await act(async()=>{jest.advanceTimersByTime(2300);callbacks[0]?.({finished:true});});expect(Haptics.impactAsync).toHaveBeenCalledTimes(6);expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
 await fireEvent.press(screen.getByRole('button',{name:'Tear off confirmation'}));await act(async()=>{await Promise.resolve();});expect(Haptics.impactAsync).toHaveBeenLastCalledWith('heavy');expect(callbacks).toHaveLength(1);await act(async()=>{jest.advanceTimersByTime(5000);});expect(Haptics.impactAsync).toHaveBeenCalledTimes(7);expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);await view.unmount();
});

it('falls back to readable data if the native animation throws or never finishes',async()=>{
 jest.useFakeTimers();jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(false);Object.defineProperty(AppState,'currentState',{configurable:true,value:'active'});
 const stop=jest.fn();jest.spyOn(Animated,'timing').mockReturnValue({start:jest.fn(),stop,reset:jest.fn()});
 const view=await show();await act(async()=>{screen.getByTestId('confirmation-paper').props.onLayout({nativeEvent:{layout:{height:500}}});});
 await act(async()=>{jest.advanceTimersByTime(3200);});
 expect(screen.queryByTestId('confirmation-paper')).toBeNull();expect(screen.getByText(a.businessName)).toBeTruthy();expect(screen.getByText(a.serviceName)).toBeTruthy();expect(screen.getByText(a.staffName)).toBeTruthy();expect(screen.getByText(a.reference)).toBeTruthy();expect(stop).toHaveBeenCalled();const count=jest.mocked(Haptics.impactAsync).mock.calls.length;await act(async()=>{jest.advanceTimersByTime(10000);});expect(Haptics.impactAsync).toHaveBeenCalledTimes(count);await view.unmount();
});
it('shows a readable fallback when native timing is unavailable',async()=>{
 jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(false);Object.defineProperty(AppState,'currentState',{configurable:true,value:'active'});
 jest.spyOn(Animated,'timing').mockImplementation(()=>{throw Error('Unsupported animation');});
 await show();await act(async()=>{screen.getByTestId('confirmation-paper').props.onLayout({nativeEvent:{layout:{height:500}}});});
 await waitFor(()=>expect(screen.queryByTestId('confirmation-paper')).toBeNull());expect(screen.getByText(a.reference)).toBeTruthy();
});
it('uses immediate readable paper for screen readers and tears without changing booking data',async()=>{
 jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(true);const timing=jest.spyOn(Animated,'timing');const before=JSON.stringify(a);
 await show();await act(async()=>{screen.getByTestId('confirmation-paper').props.onLayout({nativeEvent:{layout:{height:500}}});});
 await fireEvent.press(await screen.findByRole('button',{name:'Tear off confirmation'}));expect(JSON.stringify(a)).toBe(before);expect(timing).not.toHaveBeenCalled();expect(Haptics.impactAsync).not.toHaveBeenCalled();expect(screen.getByText(a.reference)).toBeTruthy();
});

it('tears by a downward pull without mutating the confirmed appointment',async()=>{
 jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(true);jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(false);
 let gestures:Parameters<typeof PanResponder.create>[0]={};const create=PanResponder.create;jest.spyOn(PanResponder,'create').mockImplementation(config=>{gestures=config;return create(config);});const before=JSON.stringify(a);
 await show();await act(async()=>{screen.getByTestId('confirmation-paper').props.onLayout({nativeEvent:{layout:{height:500}}});});await screen.findByRole('button',{name:'Tear off confirmation'});
 await act(async()=>{gestures.onPanResponderMove?.({} as GestureResponderEvent,{dy:90,dx:0} as PanResponderGestureState);});
 expect(screen.queryByRole('button',{name:'Tear off confirmation'})).toBeNull();expect(screen.getByText(a.reference)).toBeTruthy();expect(JSON.stringify(a)).toBe(before);
});
it('cancels the watchdog on background while accessibility settings are still pending',async()=>{
 jest.useFakeTimers();jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockReturnValue(new Promise(()=>{}));jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(false);
 let background:((state:AppStateStatus)=>void)|undefined;jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{background=listener;return {remove:jest.fn()};});const timing=jest.spyOn(Animated,'timing');
 const view=await show();await act(async()=>{screen.getByTestId('confirmation-paper').props.onLayout({nativeEvent:{layout:{height:500}}});});await act(async()=>{background?.('background');jest.advanceTimersByTime(10000);});
 expect(screen.getByTestId('confirmation-paper')).toBeTruthy();expect(await screen.findByRole('button',{name:'Tear off confirmation'})).toBeTruthy();expect(timing).not.toHaveBeenCalled();expect(Haptics.impactAsync).not.toHaveBeenCalled();await view.unmount();
});

it('retains a readable confirmation when the printer throws during render',async()=>{
 jest.spyOn(PrinterView,'ThermalPaper').mockImplementation(()=>{throw Error('Printer render failed');});jest.spyOn(console,'error').mockImplementation(()=>{});
 await render(<PreviewProvider><PrinterBoundary fallback={<NativeStaticConfirmation appointment={a} locale="en"/>}><ReceiptPrinter appointment={a} locale="en"/></PrinterBoundary></PreviewProvider>);
 await waitFor(()=>expect(PrinterView.ThermalPaper).toHaveBeenCalled());expect(screen.getByText(a.businessName)).toBeTruthy();expect(screen.getByText(a.reference)).toBeTruthy();expect(screen.getByText('No payment collected')).toBeTruthy();expect(screen.queryByTestId('confirmation-printer')).toBeNull();
});
