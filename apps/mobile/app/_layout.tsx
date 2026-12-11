import {Platform} from 'react-native';
import {usePathname} from 'expo-router';
import {PreferencesBridge} from '../src/features/customer-account';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { PreviewProvider, usePreview } from '../src/lib/preview-context';
import { HeaderControls } from '../src/components/header-controls';
import { AuthProvider } from '../src/lib/auth-context';
import {NativePushBridge} from '../src/lib/native-push';

export const unstable_settings = { anchor:'(tabs)' };
function Navigation() { const { colors,theme,t } = usePreview(); const path=usePathname();const titles:Record<string,string>={'/explore':t.explore,'/assistant':t.assistant,'/appointments':t.appointments,'/profile':t.profile}; return <><StatusBar style={theme === 'dark' ? 'light' : 'dark'} /><Stack screenOptions={{ headerStyle:{ backgroundColor:colors.background },headerTintColor:colors.text,headerShadowVisible:false,contentStyle:{ backgroundColor:colors.background },headerTitleStyle:{ fontSize:18 },headerRight:() => <HeaderControls /> }}><Stack.Screen name="(tabs)" options={{ headerShown:Platform.OS==='ios'&&path!=='/',title:titles[path]??t.home,headerBackVisible:false }} /></Stack></>; }
export default function RootLayout() { return <PreviewProvider><AuthProvider><PreferencesBridge/><NativePushBridge/><Navigation /></AuthProvider></PreviewProvider>; }
