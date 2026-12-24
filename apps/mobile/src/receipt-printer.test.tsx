import {AccessibilityInfo,Animated,AppState} from 'react-native';
import type {AppStateStatus} from 'react-native';
import {act,fireEvent,screen,waitFor,render} from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import type {CustomerAppointment} from '@rantelio/contracts';
import ReceiptPrinter from './features/receipt-printer';
import {PreviewProvider} from './lib/preview-context';
jest.mock('expo-router',()=>({...jest.requireActual('expo-router'),useFocusEffect:(effect:()=>void)=>jest.requireActual('react').useEffect(effect,[effect])}));
jest.mock('expo-haptics',()=>({impactAsync:jest.fn(async()=>{}),notificationAsync:jest.fn(async()=>{}),ImpactFeedbackStyle:{Light:'light',Heavy:'heavy'},NotificationFeedbackType:{Success:'success'}}));
const a={id:'30000000-0000-4000-8000-000000000099',businessName:'Persisted studio',address:'12 Actual Road',city:'Limassol',reference:'persisted-reference',serviceName:'Persisted haircut',staffName:'Actual professional',staffId:'assigned-id',priceCents:1890,startsAt:'2026-12-23T10:00:00Z',endsAt:'2026-12-23T10:30:00Z'} as CustomerAppointment;
beforeEach(()=>jest.clearAllMocks());
const originalAppState=Object.getOwnPropertyDescriptor(AppState,'currentState')!;
const show=()=>render(<PreviewProvider><ReceiptPrinter appointment={a} locale="en"/></PreviewProvider>);
afterEach(()=>{jest.restoreAllMocks();jest.useRealTimers();Object.defineProperty(AppState,'currentState',originalAppState);});
it('shows static authoritative details without animation or haptics under reduced motion',async()=>{
 jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(true);jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(false);const animation=jest.spyOn(Animated,'timing');
 await show();await fireEvent(screen.getByTestId('confirmation-paper'),'layout',{nativeEvent:{layout:{height:500}}});
 expect(await screen.findByText('Tear off confirmation')).toBeTruthy();expect(screen.getByText('No payment collected')).toBeTruthy();expect(screen.getByText('persisted-reference')).toBeTruthy();expect(animation).not.toHaveBeenCalled();expect(Haptics.impactAsync).not.toHaveBeenCalled();
});
it('stops the finite feed and pending haptics on background without replaying on foreground',async()=>{
 jest.useFakeTimers();jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(false);Object.defineProperty(AppState,'currentState',{configurable:true,value:'active'});
 const stop=jest.fn(),start=jest.fn();const animation=jest.spyOn(Animated,'timing').mockReturnValue({start,stop,reset:jest.fn()});const listeners:((state:AppStateStatus)=>void)[]=[];const removed:jest.Mock[]=[];
 jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{listeners.push(listener);const remove=jest.fn();removed.push(remove);return {remove};});
 const view=await show();await fireEvent(screen.getByTestId('confirmation-paper'),'layout',{nativeEvent:{layout:{height:500}}});await act(async()=>{await Promise.resolve();});
 await waitFor(()=>expect(animation).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({duration:2300,useNativeDriver:true,isInteraction:false})));
 await act(async()=>{jest.advanceTimersByTime(600);});const before=jest.mocked(Haptics.impactAsync).mock.calls.length;
 await act(async()=>{listeners.forEach(listener=>listener('background'));jest.advanceTimersByTime(5000);listeners.forEach(listener=>listener('active'));});
 expect(Haptics.impactAsync).toHaveBeenCalledTimes(before);expect(stop).toHaveBeenCalled();expect(animation).toHaveBeenCalledTimes(1);await view.unmount();expect(removed.every(remove=>remove.mock.calls.length>0)).toBe(true);
});
it('finishes once with success feedback and tears once with a finite stronger impact',async()=>{
 jest.useFakeTimers();jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);jest.spyOn(AccessibilityInfo,'isScreenReaderEnabled').mockResolvedValue(false);Object.defineProperty(AppState,'currentState',{configurable:true,value:'active'});
 const callbacks:(((value:{finished:boolean})=>void)|undefined)[]=[];
 jest.spyOn(Animated,'timing').mockImplementation(()=>({start:callback=>{callbacks.push(callback);},stop:jest.fn(),reset:jest.fn()}));
 const view=await show();await fireEvent(screen.getByTestId('confirmation-paper'),'layout',{nativeEvent:{layout:{height:500}}});await act(async()=>{await Promise.resolve();});
 await act(async()=>{jest.advanceTimersByTime(2300);callbacks[0]?.({finished:true});});expect(Haptics.impactAsync).toHaveBeenCalledTimes(6);expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
 await fireEvent.press(screen.getByRole('button',{name:'Tear off confirmation'}));await act(async()=>{await Promise.resolve();});expect(Haptics.impactAsync).toHaveBeenLastCalledWith('heavy');expect(callbacks).toHaveLength(2);await act(async()=>{callbacks[1]?.({finished:true});jest.advanceTimersByTime(5000);});expect(Haptics.impactAsync).toHaveBeenCalledTimes(7);expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);await view.unmount();
});
