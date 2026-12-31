import {Platform} from 'react-native';
import {usePathname} from 'expo-router';
import {AuthConnectionBanner} from '../src/components/auth-connection';
import {PreferencesBridge} from '../src/features/customer-account';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { PreviewProvider, usePreview } from '../src/lib/preview-context';
import { HeaderControls } from '../src/components/header-controls';
import { AuthProvider } from '../src/lib/auth-context';
import {NativePushBridge} from '../src/lib/native-push';
import {ProfessionalResumeBridge} from '../src/features/professional-resume';
import {AppNotifications} from '../src/components/notifications';

export const unstable_settings = { anchor:'(tabs)' };
function Navigation() { const { colors,theme,t } = usePreview(); const path=usePathname();const titles:Record<string,string>={'/explore':t.explore,'/assistant':t.assistant,'/appointments':t.appointments,'/profile':t.profile}; return <><StatusBar style={theme === 'dark' ? 'light' : 'dark'} /><Stack screenOptions={{ headerStyle:{ backgroundColor:colors.background },headerTintColor:colors.text,headerShadowVisible:false,contentStyle:{ backgroundColor:colors.background },headerTitleStyle:{ fontSize:18 },headerRight:() => <HeaderControls /> }}><Stack.Screen name="workspace/[businessId]" options={{headerShown:false}}/><Stack.Screen name="(tabs)" options={{ headerShown:Platform.OS==='ios'&&path!=='/'&&path!=='/explore',title:titles[path]??t.home,headerBackVisible:false }} /><Stack.Screen name="explore-filters" options={{headerShown:false,presentation:Platform.OS==='web'?'transparentModal':'formSheet',sheetAllowedDetents:[0.9,1],sheetGrabberVisible:true,sheetCornerRadius:28,...(Platform.OS==='web'?{animation:'none',contentStyle:{backgroundColor:'transparent'}}:{})}}/><Stack.Screen name="business/[slug]" options={{headerShown:false}}/><Stack.Screen name="business/[slug]/service" options={{headerShown:false,presentation:Platform.OS==='web'?'transparentModal':'formSheet',sheetAllowedDetents:[0.6,1],sheetGrabberVisible:true,sheetCornerRadius:28,...(Platform.OS==='web'?{animation:'none',contentStyle:{backgroundColor:'transparent'}}:{})}}/></Stack></>; }
export default function RootLayout() { return <PreviewProvider><AuthProvider><AppNotifications><PreferencesBridge/><NativePushBridge/><ProfessionalResumeBridge/><AuthConnectionBanner/><Navigation /></AppNotifications></AuthProvider></PreviewProvider>; }
