import {z} from 'zod';
import {BookingError} from './booking';
const schema=z.object({version:z.literal(1),id:z.uuid(),actorId:z.uuid(),businessId:z.uuid(),token:z.uuid().nullable()}).strict();
export type ManagementMarker=z.infer<typeof schema>;
export type ManagementMarkerRecord={kind:'pending';raw:string;marker:ManagementMarker}|{kind:'corrupt';raw:string};
type Storage={getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>void;removeItem:(key:string)=>void};
const key=(actor:string)=>`rantelio.management.v1.${z.uuid().parse(actor)}`;
export const managementMarkerKey=key;
export const managementMarkerSchema=schema;
export function readManagementMarker(storage:Storage,actor:string):ManagementMarkerRecord|null{
 const raw=storage.getItem(key(actor));if(raw===null)return null;
 try{const parsed=schema.safeParse(JSON.parse(raw));if(parsed.success&&parsed.data.actorId===actor)return {kind:'pending',raw,marker:parsed.data};}catch{/* Raw bytes remain local and opaque. */}
 return {kind:'corrupt',raw};
}
/** Persist only identity, never an operation payload or contact fields. */
export function writeManagementMarker(storage:Storage,actor:string,marker:ManagementMarker):string{
 const parsed=schema.safeParse(marker);if(!parsed.success||parsed.data.actorId!==actor)throw new BookingError('VALIDATION');
 if(storage.getItem(key(actor))!==null)throw new BookingError('IDEMPOTENCY_CONFLICT');
 const raw=JSON.stringify(parsed.data);storage.setItem(key(actor),raw);
 if(storage.getItem(key(actor))!==raw)throw new BookingError('TEMPORARY_FAILURE');return raw;
}
export function clearManagementMarker(storage:Storage,actor:string,raw:string|null):boolean{
 if(storage.getItem(key(actor))!==raw)return false;if(raw!==null)storage.removeItem(key(actor));return true;
}
