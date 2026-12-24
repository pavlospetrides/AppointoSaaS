import {z} from 'zod';
import {businessDraftSchema,businessMediaSchema} from './business.ts';
const base={businessId:z.uuid(),expectedActorId:z.uuid()};
export const businessUpdateCommandSchema=z.discriminatedUnion('operation',[
 z.object({...base,operation:z.literal('changes')}).strict(),
 z.object({...base,operation:z.enum(['profileDecision','mediaDecision']),id:z.uuid(),action:z.enum(['approve','reject']),reason:z.string().trim().min(1).max(500),requestId:z.uuid()}).strict(),
]);
export const businessUpdatesSchema=z.object({profile:z.object({id:z.uuid(),profile:businessDraftSchema}).nullable(),media:z.array(businessMediaSchema)}).strict();
export type BusinessUpdateCommand=z.infer<typeof businessUpdateCommandSchema>;
