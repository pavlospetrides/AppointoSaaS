import {Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type {PreparedPhoto} from './prepare-business-photo';
type PhotoIntent={id:string;asset:PreparedPhoto};
export type PendingPhoto=PhotoIntent&{replacement?:PhotoIntent};
const writes=new Map<string,Promise<void>>();
export const photoPendingKey=(actor:string,business:string,kind:string,staff?:string|null)=>`rantelio.photo.v1.${actor}.${business}.${kind}.${staff??'none'}`;
export async function readPendingPhoto(key:string):Promise<PendingPhoto|null>{
 const raw=Platform.OS==='web'?window.localStorage.getItem(key):await SecureStore.getItemAsync(key);
 if(!raw)return null;
 const value=JSON.parse(raw) as PendingPhoto;
 const valid=(item:PhotoIntent)=>item&&/^[a-f0-9-]{36}$/i.test(item.id)&&item.asset&&typeof item.asset.uri==='string'&&['image/jpeg','image/png'].includes(item.asset.mimeType)&&Number.isFinite(item.asset.fileSize)&&item.asset.fileSize>0;
 if(!valid(value)||value.replacement&&(!valid(value.replacement)||value.replacement.id===value.id))throw Error('RECOVERY');
 return value;
}
export function writePendingPhoto(key:string,value:PendingPhoto|null):Promise<void>{
 const next=(writes.get(key)??Promise.resolve()).catch(()=>{}).then(()=>store(key,value));
 writes.set(key,next);
 void next.finally(()=>{if(writes.get(key)===next)writes.delete(key);}).catch(()=>{});
 return next;
}
async function store(key:string,value:PendingPhoto|null){
 if(Platform.OS==='web'){if(value)window.localStorage.setItem(key,JSON.stringify(value));else window.localStorage.removeItem(key);return;}
 if(value)await SecureStore.setItemAsync(key,JSON.stringify(value),{keychainAccessible:SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY});else await SecureStore.deleteItemAsync(key);
}
