import {useEffect} from 'react';
import {Platform,AppState} from 'react-native';
import {useRouter} from 'expo-router';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import type {NotificationResult} from '@rantelio/api-client';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import {z} from 'zod';
import {customerAccount,notificationPath,subscribeAccount} from '@rantelio/api-client';
import {authClient} from './auth-client';
import {useAuth} from './auth-context';
import {notificationTransport} from './notification-client';
import {registerExplainedPush,pushPermissionGranted} from './push-registration';
export const pushConfigured=Platform.OS!=='web'&&process.env.EXPO_PUBLIC_PUSH_REGISTRATION_ENABLED==='true';
export async function openNotificationDestination(destination:NotificationResult<'resolve'>,navigate:(path:string)=>void){
 const path=notificationPath(destination);
 if(!destination.businessId){navigate(path);return;}
 const base=new URL(process.env.EXPO_PUBLIC_SITE_URL??'http://localhost:3000');
 if(base.protocol!=='https:'&&!(base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname)))throw Error('NOTIFICATION_UNAVAILABLE');
 await Linking.openURL(new URL(path,base.origin).href);
}
const installationKey='rantelio.notification.installation';
async function installation(){let id=await SecureStore.getItemAsync(installationKey);if(!id){id=Crypto.randomUUID();await SecureStore.setItemAsync(installationKey,id);}return id;}
const projectId=()=>z.uuid().parse(Constants.expoConfig?.extra?.eas?.projectId??Constants.easConfig?.projectId);
export async function removePushDevice(actor:string){if(Platform.OS==='web')return;const id=await SecureStore.getItemAsync(installationKey);if(id)await notificationTransport({operation:'removeDevice',expectedActorId:actor,installationId:id});}
async function saveToken(actor:string){const Notifications=await import('expo-notifications');const token=(await Notifications.getExpoPushTokenAsync({projectId:projectId()})).data;await notificationTransport({operation:'registerDevice',expectedActorId:actor,installationId:await installation(),token,platform:Platform.OS==='ios'?'ios':'android'});}
export async function enableExplainedPush(actor:string){
 if(!pushConfigured)return 'disabled' as const;
 const Device=await import('expo-device');if(!Device.isDevice)return 'disabled' as const;
 const Notifications=await import('expo-notifications');
 projectId();
 if(Platform.OS==='android')await Notifications.setNotificationChannelAsync('appointments',{name:'Rantelio',importance:Notifications.AndroidImportance.DEFAULT});
 return registerExplainedPush({permission:async()=>pushPermissionGranted(await Notifications.getPermissionsAsync()),request:async()=>pushPermissionGranted(await Notifications.requestPermissionsAsync()),token:async()=>(await Notifications.getExpoPushTokenAsync({projectId:projectId()})).data,register:async token=>{await notificationTransport({operation:'registerDevice',expectedActorId:actor,installationId:await installation(),token,platform:Platform.OS==='ios'?'ios':'android'});},remove:()=>removePushDevice(actor)});
}
export function NativePushBridge(){
 const {access,loading}=useAuth();const actor=loading?null:access?.profile.id??null;const router=useRouter();
 useEffect(()=>{
  if(!actor||!pushConfigured||!authClient)return;let active=true;const cleanups:(()=>void)[]=[];
  void (async()=>{
   const Notifications=await import('expo-notifications');if(!active)return;
   const reconcile=async()=>{const profile=await customerAccount(authClient!,{operation:'profile',expectedActorId:actor});if(!active)return;if(profile.preferences.pushNotifications&&pushPermissionGranted(await Notifications.getPermissionsAsync()))await saveToken(actor);else await removePushDevice(actor);};
   cleanups.push(subscribeAccount(()=>{void reconcile().catch(()=>undefined);}));
   const foreground=AppState.addEventListener('change',state=>{if(state==='active')void reconcile().catch(()=>undefined);});cleanups.push(()=>foreground.remove());
   const rotated=Notifications.addPushTokenListener(()=>{void reconcile().catch(()=>undefined);});cleanups.push(()=>rotated.remove());
   const open=async(data:unknown)=>{const parsed=z.object({notificationId:z.uuid()}).strict().safeParse(data);if(!active||!parsed.success)return;const destination=await notificationTransport({operation:'resolve',expectedActorId:actor,id:parsed.data.notificationId});if(active)await openNotificationDestination(destination,path=>router.push(path));};
   const tapped=Notifications.addNotificationResponseReceivedListener(response=>{void open(response.notification.request.content.data).catch(()=>undefined);});cleanups.push(()=>tapped.remove());
   const last=await Notifications.getLastNotificationResponseAsync();if(last){await Notifications.clearLastNotificationResponseAsync();await open(last.notification.request.content.data);}
   if(active)await reconcile();
  })().catch(()=>undefined);
  return()=>{active=false;for(const cleanup of cleanups)cleanup();};
 },[actor,router]);
 return null;
}
