type Entry={at:string;event:string;generation?:number;actorGeneration?:number;memberships?:number;reason?:string;mode?:'business'|'customer'};
const entries:Entry[]=[];
/** Fixed metadata only: no user IDs, paths, errors, payloads, credentials or tokens. */
export function nativeDiagnostic(event:string,details:Omit<Entry,'at'|'event'>={}){
 const entry={at:new Date().toISOString(),event,...details};entries.push(entry);if(entries.length>80)entries.shift();
 if(process.env.EXPO_PUBLIC_DIAGNOSTICS_ENABLED==='true')console.info('[rantelio-native]',JSON.stringify(entry));
}
export const nativeDiagnostics=()=>entries.map(entry=>({...entry}));
