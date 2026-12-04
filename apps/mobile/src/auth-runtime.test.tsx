import {Platform} from 'react-native';
jest.mock('react-native',()=>({Platform:{OS:'web'}}));
jest.mock('expo-secure-store',()=>({AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY:0}));
jest.mock('expo-crypto',()=>({}));
jest.mock('react-native-url-polyfill/auto',()=>({}));

it('server rendering does not retain a Supabase auto-refresh interval or persisted session',async()=>{
 expect(Platform.OS).toBe('web');
 const originalWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
 const originalUrl=process.env.EXPO_PUBLIC_SUPABASE_URL,originalKey=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 process.env.EXPO_PUBLIC_SUPABASE_URL='https://pdraombytacqqseueuvf.supabase.co';process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_publishable_runtime_fixture_not_a_credential';
 Object.defineProperty(globalThis,'window',{configurable:true,value:undefined,writable:true});
 let client:import('@supabase/supabase-js').SupabaseClient|null=null;
 try{
  jest.isolateModules(()=>{client=jest.requireActual('./lib/auth-client').authClient;});
  const instance=client as unknown as import('@supabase/supabase-js').SupabaseClient;
  await instance.auth.initialize();
  const lifecycle=instance.auth as unknown as {autoRefreshTicker:unknown;persistSession:boolean};
  expect(lifecycle.autoRefreshTicker).toBeNull();expect(lifecycle.persistSession).toBe(false);
 }finally{
  if(client)await (client as import('@supabase/supabase-js').SupabaseClient).auth.stopAutoRefresh();
  if(originalWindow)Object.defineProperty(globalThis,'window',originalWindow);else Reflect.deleteProperty(globalThis,'window');
  if(originalUrl===undefined)delete process.env.EXPO_PUBLIC_SUPABASE_URL;else process.env.EXPO_PUBLIC_SUPABASE_URL=originalUrl;
  if(originalKey===undefined)delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;else process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=originalKey;
 }
});
