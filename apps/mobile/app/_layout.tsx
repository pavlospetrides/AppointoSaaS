import {PreferencesBridge} from '../src/features/customer-account';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { PreviewProvider, usePreview } from '../src/lib/preview-context';
import { HeaderControls } from '../src/components/header-controls';
import { AuthProvider } from '../src/lib/auth-context';
import {NativePushBridge} from '../src/lib/native-push';

export const unstable_settings = { anchor:'(tabs)' };
function Navigation() { const { colors,theme } = usePreview(); return <><StatusBar style={theme === 'dark' ? 'light' : 'dark'} /><Stack screenOptions={{ headerStyle:{ backgroundColor:colors.background },headerTintColor:colors.text,headerShadowVisible:false,contentStyle:{ backgroundColor:colors.background },headerTitleStyle:{ fontSize:18 },headerRight:() => <HeaderControls /> }}><Stack.Screen name="(tabs)" options={{ headerShown:false }} /></Stack></>; }
export default function RootLayout() { return <PreviewProvider><AuthProvider><PreferencesBridge/><NativePushBridge/><Navigation /></AuthProvider></PreviewProvider>; }
