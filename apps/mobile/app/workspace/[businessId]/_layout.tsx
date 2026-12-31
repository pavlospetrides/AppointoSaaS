import {Stack} from 'expo-router';
import {BusinessWorkspaceProvider} from '../../../src/features/workspace-context';
import {usePreview} from '../../../src/lib/preview-context';
export default function Layout(){const {colors}=usePreview();return <BusinessWorkspaceProvider><Stack screenOptions={{headerStyle:{backgroundColor:colors.background},headerTintColor:colors.text,contentStyle:{backgroundColor:colors.background}}}><Stack.Screen name="(tabs)" options={{headerShown:false}}/></Stack></BusinessWorkspaceProvider>;}
