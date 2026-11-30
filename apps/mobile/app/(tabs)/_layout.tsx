import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Brand, Icon, Label } from '../../src/components/ui';
import { usePreview } from '../../src/lib/preview-context';
import { HeaderControls } from '../../src/components/header-controls';

export default function TabLayout() {
  const { colors,t } = usePreview(); const insets = useSafeAreaInsets();
  return <Tabs screenOptions={{ headerStyle:{ backgroundColor:colors.background },headerTintColor:colors.text,headerShadowVisible:false,headerTitleStyle:{ fontSize:18 },headerRight:() => <HeaderControls />,tabBarActiveTintColor:colors.accent,tabBarInactiveTintColor:colors.muted,tabBarStyle:{ backgroundColor:colors.surface,borderTopColor:colors.border,height:76 + insets.bottom,paddingBottom:insets.bottom + 8,paddingTop:10 },tabBarLabelStyle:{ fontSize:13,fontWeight:'500',marginHorizontal:0,width:'100%',textAlign:'center' },sceneStyle:{ backgroundColor:colors.background } }}><Tabs.Screen name="index" options={{ title:t.home,headerTitle:() => <Brand />,tabBarIcon:({ color }) => <Icon name="home" color={color} /> }} /><Tabs.Screen name="explore" options={{ title:t.explore,tabBarLabel:t.tabSearch,tabBarAccessibilityLabel:t.explore,tabBarIcon:({ color }) => <Icon name="search" color={color} /> }} /><Tabs.Screen name="assistant" options={{ title:t.assistant,tabBarIcon:({ color }) => <Icon name="spark" color={color} /> }} /><Tabs.Screen name="appointments" options={{ title:t.appointments,tabBarLabel:({ color }) => <Label kind="small" numberOfLines={1} style={{ width:64,color,textAlign:'center',flexShrink:0 }}>{t.bookings}</Label>,tabBarAccessibilityLabel:t.appointments,tabBarIcon:({ color }) => <Icon name="calendar" color={color} /> }} /><Tabs.Screen name="profile" options={{ title:t.profile,tabBarIcon:({ color }) => <Icon name="user" color={color} /> }} /></Tabs>;
}
