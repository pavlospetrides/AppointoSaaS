import {PreviewProvider} from './lib/preview-context';
import {act,fireEvent,render,screen} from '@testing-library/react-native';
import {Platform} from 'react-native';
import {SetupPicker} from './components/setup-picker';
let mockPicker:{onValueChange:(event:unknown,date:Date)=>void;onDismiss:()=>void;disabled?:boolean};
jest.mock('@expo/ui/community/datetime-picker',()=>({DateTimePicker:(props:typeof mockPicker)=>{mockPicker=props;return null;}}));
jest.mock('./components/ui',()=>{const RN=jest.requireActual('react-native');return {Label:({children}:{children:React.ReactNode})=><RN.Text>{children}</RN.Text>,Panel:({children}:{children:React.ReactNode})=><RN.View>{children}</RN.View>,Action:({title,onPress,disabled}:{title:string;onPress:()=>void;disabled:boolean})=><RN.Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} disabled={disabled}/>};});
it.each(['ios','android'] as const)('forwards a native %s time callback before confirmation and ignores events after unmount',async os=>{
 const original=Platform.OS;Object.defineProperty(Platform,'OS',{configurable:true,value:os});
 try{
  const changed=jest.fn(),view=await render(<PreviewProvider><SetupPicker label="Monday start" value="09:00" onChange={changed}/></PreviewProvider>);await fireEvent.press(screen.getByRole('button',{name:'Monday start: 09:00'}));
  const callback=mockPicker.onValueChange;await act(async()=>callback({},new Date(2026,0,15,10,30)));
  expect(changed).toHaveBeenLastCalledWith('10:30');if(os==='ios')await fireEvent.press(screen.getByRole('button',{name:'OK'}));
  await view.unmount();await act(async()=>callback({},new Date(2026,0,15,11,45)));expect(changed).toHaveBeenCalledTimes(1);
 }finally{Object.defineProperty(Platform,'OS',{configurable:true,value:original});}
});
