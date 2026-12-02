import {z} from 'zod';
import {bookingConfirmationSchema,bookingPolicySchema,createBookingSchema,cancelBookingSchema,rescheduleBookingSchema} from './booking.ts';
import {businessSlugSchema} from './business.ts';
export const bookingOptionSchema=z.object({locationId:z.uuid(),address:z.string(),city:z.string(),district:z.string(),serviceId:z.uuid(),serviceName:z.string(),description:z.string(),priceCents:z.number().int().min(0).max(100000000),durationMinutes:z.number().int().min(1).max(720),staffId:z.uuid(),staffName:z.string()}).strict();
export const bookingInventorySchema=z.object({businessId:z.uuid(),serverNow:z.iso.datetime({offset:true}),policy:bookingPolicySchema,options:z.array(bookingOptionSchema)}).strict();
export type BookingInventory=z.infer<typeof bookingInventorySchema>;
export type BookingOption=z.infer<typeof bookingOptionSchema>;
export const customerAppointmentSchema=bookingConfirmationSchema.safeExtend({businessName:z.string(),businessSlug:businessSlugSchema,address:z.string(),city:z.string(),staffName:z.string()});
export type CustomerAppointment=z.infer<typeof customerAppointmentSchema>;
export const customerAppointmentQuerySchema=z.object({id:z.uuid().optional(),expectedActorId:z.uuid().optional(),view:z.enum(['all','upcoming','past','cancelled']).default('all'),limit:z.number().int().min(1).max(50).default(20),offset:z.number().int().min(0).max(10000).default(0)}).strict();
export type CustomerAppointmentQuery=z.input<typeof customerAppointmentQuerySchema>;
export const customerAppointmentPageSchema=z.object({appointments:z.array(customerAppointmentSchema).max(50),nextOffset:z.number().int().min(0).nullable()}).strict();
export const pendingBookingIntentSchema=z.discriminatedUnion('operation',[
 z.object({operation:z.literal('create'),payload:createBookingSchema}).strict(),
 z.object({operation:z.literal('cancel'),payload:cancelBookingSchema}).strict(),
 z.object({operation:z.literal('reschedule'),payload:rescheduleBookingSchema}).strict(),
]);
export type PendingBookingIntent=z.infer<typeof pendingBookingIntentSchema>;
export const bookingRecoveryIdentitySchema=z.object({operation:z.enum(['create','cancel','reschedule']),idempotencyKey:z.string().min(8).max(128),expectedRecoveryToken:z.uuid().nullable()}).strict();
export const bookingRecoveryQuerySchema=z.object({mode:z.enum(['inspect','settle']),expectedActorId:z.uuid(),identity:bookingRecoveryIdentitySchema.nullable(),expectedToken:z.uuid().nullable().optional()}).strict().refine(q=>q.mode!=='settle'||q.expectedToken!==undefined,'Settlement requires the inspected token');
export const bookingRecoveryResultSchema=z.object({state:z.enum(['unknown','unresolved','recorded','recorded_private','retired','settled','changed']),token:z.uuid().nullable(),appointment:customerAppointmentSchema.nullable(),recent:customerAppointmentPageSchema.nullable()}).strict().refine(r=>(r.state!=='settled'||r.token!==null)&&(r.state!=='recorded'||r.appointment!==null),'Invalid recovery evidence');
export type BookingRecoveryQuery=z.infer<typeof bookingRecoveryQuerySchema>;
export type BookingRecoveryResult=z.infer<typeof bookingRecoveryResultSchema>;
