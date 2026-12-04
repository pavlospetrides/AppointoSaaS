/** Testable permission lifecycle: caller explains purpose before invoking this function. */
export type PushRegistration={permission:()=>Promise<boolean>;request:()=>Promise<boolean>;token:()=>Promise<string>;register:(token:string)=>Promise<void>;remove:()=>Promise<void>};
/** Expo IosAuthorizationStatus.PROVISIONAL is 3; provisional authorization is usable. */
export const pushPermissionGranted=(s:{granted:boolean;ios?:{status:number}})=>s.granted||s.ios?.status===3;
export async function registerExplainedPush(adapter:PushRegistration){
 if(!await adapter.permission()&&!await adapter.request()){await adapter.remove();return 'denied' as const;}
 await adapter.register(await adapter.token());return 'registered' as const;
}
