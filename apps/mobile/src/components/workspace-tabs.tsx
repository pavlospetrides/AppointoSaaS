import {Tabs} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {usePreview} from '../lib/preview-context';
import {workspaceCopy} from '../features/workspace-copy';
import {HeaderControls} from './header-controls';
import {Icon} from './ui';
export default function WorkspaceTabs(){
 const {colors,locale}=usePreview(),c=workspaceCopy[locale],insets=useSafeAreaInsets();
 return <Tabs screenOptions={{headerStyle:{backgroundColor:colors.background},headerTintColor:colors.text,headerShadowVisible:false,headerRight:()=> <HeaderControls/>,tabBarActiveTintColor:colors.accent,tabBarInactiveTintColor:colors.muted,tabBarStyle:{backgroundColor:colors.surface,borderTopColor:colors.border,height:64+insets.bottom,paddingBottom:insets.bottom+8,paddingTop:6},sceneStyle:{backgroundColor:colors.background}}}><Tabs.Screen name="index" options={{title:c.dashboard,tabBarIcon:({color})=><Icon name="home" color={color}/>}}/><Tabs.Screen name="calendar" options={{title:c.calendar,tabBarIcon:({color})=><Icon name="calendar" color={color}/>}}/><Tabs.Screen name="team" options={{title:c.team,tabBarIcon:({color})=><Icon name="user" color={color}/>}}/><Tabs.Screen name="more" options={{title:c.more,tabBarIcon:({color})=><Icon name="settings" color={color}/>}}/></Tabs>;
}
