import {act,fireEvent,render,screen} from '@testing-library/react-native';
import {Keyboard,Platform,Text} from 'react-native';
import {KeyboardForm,KeyboardInput} from './components/keyboard-form';
const mockScroll=jest.fn(),mockEvents=new Map<string,(event:unknown)=>void>(),mockRemove=jest.fn();let mockAvoidance:{enabled?:boolean},mockBottom=700;
jest.mock('react-native',()=>{
 const RN=jest.requireActual('react-native'),React=jest.requireActual('react');
 return Object.defineProperties(Object.create(RN),{KeyboardAvoidingView:{value:(props:object)=>{mockAvoidance=props;return React.createElement(RN.View,props);}},ScrollView:{value:React.forwardRef(function MockScrollView(props:object,ref:unknown){React.useImperativeHandle(ref,()=>({measureInWindow:(callback:(x:number,y:number,width:number,height:number)=>void)=>callback(0,100,390,mockBottom-100),scrollTo:mockScroll}));return React.createElement(RN.View,props);})},TextInput:{value:React.forwardRef(function MockTextInput(props:object,ref:unknown){React.useImperativeHandle(ref,()=>({measureInWindow:(callback:(x:number,y:number,width:number,height:number)=>void)=>callback(0,620,300,52)}));return React.createElement(RN.TextInput,props);})}});
});
beforeEach(()=>{jest.useFakeTimers();mockScroll.mockReset();mockBottom=700;mockEvents.clear();jest.spyOn(Keyboard,'addListener').mockImplementation((name,callback)=>{mockEvents.set(name,callback as (event:unknown)=>void);return {remove:mockRemove};});});
afterEach(()=>{jest.useRealTimers();jest.restoreAllMocks();});
it.each(['ios','android'])('scrolls a low field and error gap above the %s keyboard without double avoidance, and cleans up',async os=>{
 const cancel=jest.spyOn(globalThis,'cancelAnimationFrame');const original=Platform.OS;Object.defineProperty(Platform,'OS',{configurable:true,value:os});
 try{
  const view=await render(<KeyboardForm footer={<Text>Reachable Continue</Text>}><KeyboardInput accessibilityLabel="Bottom multiline" multiline value="Retained input"/></KeyboardForm>);
  await fireEvent(screen.getByLabelText('Bottom multiline'),'focus',{nativeEvent:{}});await act(()=>jest.runOnlyPendingTimers());mockScroll.mockClear();
  if(os==='android')mockBottom=400;
  await act(async()=>{mockEvents.get(os==='ios'?'keyboardWillChangeFrame':'keyboardDidShow')?.({endCoordinates:{screenY:500}});jest.runOnlyPendingTimers();});
  expect(mockScroll).toHaveBeenLastCalledWith({y:os==='ios'?220:320,animated:false});expect(mockAvoidance.enabled).toBe(os==='ios');expect(screen.getByText('Reachable Continue')).toBeTruthy();expect(screen.getByLabelText('Bottom multiline').props.value).toBe('Retained input');
  await fireEvent(screen.getByLabelText('Bottom multiline'),'blur',{nativeEvent:{}});await act(()=>jest.runOnlyPendingTimers());mockScroll.mockClear();await act(async()=>{mockEvents.get('keyboardDidShow')?.({endCoordinates:{screenY:500}});jest.runOnlyPendingTimers();});expect(mockScroll).not.toHaveBeenCalled();await act(async()=>mockEvents.get('keyboardDidShow')?.({endCoordinates:{screenY:500}}));await view.unmount();expect(mockRemove).toHaveBeenCalled();expect(cancel).toHaveBeenCalled();
 }finally{Object.defineProperty(Platform,'OS',{configurable:true,value:original});}
});
