import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@rantelio/contracts';
import { createSecureSessionStorage,publicAuthConfig } from '@rantelio/api-client';

// PKCE must never fall back to Math.random on native runtimes lacking Web Crypto.
if (Platform.OS !== 'web' && !globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis,'crypto',{ configurable:true,value:{
    getRandomValues:<T extends Uint8Array | Uint32Array | Int32Array>(value:T)=>{ if (value.byteLength > 65536) throw new Error('Random buffer too large');Crypto.getRandomValues(new Uint8Array(value.buffer,value.byteOffset,value.byteLength));return value; },
    subtle:{ digest:async(algorithm:string,data:Uint8Array)=>{
      if (algorithm !== 'SHA-256') throw new Error('Unsupported digest');
      return Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,Uint8Array.from(data).buffer);
    } },
  } });
}
const config = publicAuthConfig(process.env.EXPO_PUBLIC_SUPABASE_URL,process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,process.env.EXPO_PUBLIC_APP_ENV??'development');
const options = { keychainAccessible:SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const storage = Platform.OS === 'web' ? {
  getItem:async(key:string)=>typeof window === 'undefined' ? null:window.sessionStorage.getItem(key),
  setItem:async(key:string,value:string)=>{ window.sessionStorage.setItem(key,value); },
  removeItem:async(key:string)=>{ window.sessionStorage.removeItem(key); },
}:createSecureSessionStorage({ get:key=>SecureStore.getItemAsync(key,options),set:(key,value)=>SecureStore.setItemAsync(key,value,options),remove:key=>SecureStore.deleteItemAsync(key,options) });
// Every Expo server render evaluates this module in a fresh context. A refresh
// interval would retain that entire context after the response, even for guests.
const serverRendering=Platform.OS==='web'&&typeof window==='undefined';
export const authClient = config ? createClient<Database>(config.url,config.key,{ auth:{ storage,autoRefreshToken:!serverRendering,persistSession:!serverRendering,detectSessionInUrl:false,flowType:'pkce' } }):null;
