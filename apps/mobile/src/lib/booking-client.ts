import {Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import {BookingError,createSecureSessionStorage,getBookingInventory,getCustomerAppointments,searchAvailableAppointments,searchRescheduleAvailability,submitPendingIntent,reconcileBookingRecovery} from '@rantelio/api-client';
import type {BookingTransport} from '@rantelio/api-client/customer-react';
import type {IntentStorage} from '@rantelio/api-client';
import {authClient} from './auth-client';
const client=()=>{if(!authClient)throw new BookingError('TEMPORARY_FAILURE');return authClient;};
export const bookingTransport:BookingTransport={
 inventory:(businessId,signal)=>getBookingInventory(client(),businessId,signal),search:(query,signal)=>searchAvailableAppointments(client(),query,signal),
 rescheduleSearch:(id,version,query,signal)=>searchRescheduleAvailability(client(),id,version,query,signal),
 appointments:(query,signal)=>getCustomerAppointments(client(),query,signal),submit:intent=>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),30000);return submitPendingIntent(client(),intent,controller.signal).finally(()=>clearTimeout(timer));},
 recovery:query=>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),30000);return reconcileBookingRecovery(client(),query,controller.signal).finally(()=>clearTimeout(timer));},
 verifyUser:async()=>{const result=await client().auth.getUser();if(result.error||!result.data.user?.email_confirmed_at)return null;const access=await client().rpc('get_my_access');return access.error?null:result.data.user.id;},
};
export const bookingStorage:IntentStorage=Platform.OS==='web'?{
 getItem:async(key:string)=>typeof window==='undefined'?null:window.localStorage.getItem(key),setItem:async(key:string,value:string)=>{window.localStorage.setItem(key,value);},removeItem:async(key:string)=>{window.localStorage.removeItem(key);},
 withLock:async(user,task)=>{if(!navigator.locks)throw new BookingError('TEMPORARY_FAILURE');return navigator.locks.request(`rantelio.booking.${user}`,task);},
}:createSecureSessionStorage({get:key=>SecureStore.getItemAsync(key),set:(key,value)=>SecureStore.setItemAsync(key,value,{keychainAccessible:SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY}),remove:key=>SecureStore.deleteItemAsync(key)},'rantelio.booking.secure.v1',{strictBookingRecovery:true});
export const bookingRequestKey=()=>Crypto.randomUUID();
