import {z} from 'zod';
/** An empty catalogue read is never proof an uncertain upload can be forgotten. */
export const mediaRecoveryRequestSchema=z.object({operation:z.literal('recover'),businessId:z.uuid(),mediaId:z.uuid(),expectedActorId:z.uuid(),kind:z.enum(['logo','cover','gallery','professional']),staffId:z.uuid().optional(),mimeType:z.enum(['image/jpeg','image/png','image/webp']),retireActive:z.boolean().default(false)}).strict().refine(value=>(value.kind==='professional')===Boolean(value.staffId));
export const mediaRecoveryResultSchema=z.object({id:z.uuid(),state:z.enum(['committed','active','retired'])}).strict();
export type MediaRecoveryResult=z.infer<typeof mediaRecoveryResultSchema>;
/** Promote only after a fenced retirement and a fresh authoritative absence check. */
export function retirePhotoIntent<T>(pending:{id:string;asset:T;replacement?:{id:string;asset:T}},proof:MediaRecoveryResult,attached:boolean,nextId:string){
 if(proof.id!==pending.id||proof.state!=='retired'||attached)throw Error('RECOVERY');
 const next=pending.replacement??{id:nextId,asset:pending.asset};
 if(!z.uuid().safeParse(next.id).success||next.id===pending.id)throw Error('RECOVERY');
 return next;
}
