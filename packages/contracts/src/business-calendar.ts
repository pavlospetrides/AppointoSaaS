import {z} from 'zod';
import {bookingConfirmationSchema,manualBookingSchema,cancelBookingSchema,rescheduleBookingSchema,updateBookingStatusSchema} from './booking.ts';
import {operationalExceptionSchema} from './operations.ts';
import {availabilityQuerySchema} from './availability.ts';
const actor={businessId:z.uuid(),expectedActorId:z.uuid()};
const nullableText=z.string().nullable();
export const businessCalendarQuerySchema=z.object({...actor,dateFrom:z.iso.date(),dateTo:z.iso.date(),locationId:z.uuid().nullable().optional(),staffId:z.uuid().nullable().optional(),serviceId:z.uuid().nullable().optional(),status:z.enum(['confirmed','completed','cancelled','no_show']).nullable().optional(),id:z.uuid().optional(),limit:z.number().int().min(1).max(100).default(100),offset:z.number().int().min(0).max(10000).default(0)}).strict().refine(q=>q.dateFrom<=q.dateTo&&(Date.parse(q.dateTo)-Date.parse(q.dateFrom))/86400000<7);
export const businessAppointmentSchema=bookingConfirmationSchema.safeExtend({staffName:z.string(),address:z.string(),city:z.string(),customerName:nullableText,contactPhone:nullableText,occupiedFrom:z.iso.datetime({offset:true}),occupiedUntil:z.iso.datetime({offset:true}),cancelledAt:z.iso.datetime({offset:true}).nullable(),cancellationReason:nullableText});
export const calendarSummarySchema=z.object({total:z.number().int().nonnegative(),confirmed:z.number().int().nonnegative(),completed:z.number().int().nonnegative(),cancelled:z.number().int().nonnegative(),noShow:z.number().int().nonnegative(),upcoming:z.number().int().nonnegative(),bookedValueCents:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)}).strict();
export const businessCalendarPageSchema=z.object({role:z.enum(['owner','manager','staff']),business:z.object({name:z.string(),slug:z.string(),published:z.boolean()}).strict(),from:z.iso.datetime({offset:true}),until:z.iso.datetime({offset:true}),appointments:z.array(businessAppointmentSchema).max(100),nextOffset:z.number().int().nonnegative().nullable(),summary:calendarSummarySchema}).strict();
export const businessAppointmentDetailSchema=z.object({appointment:businessAppointmentSchema,events:z.array(z.object({event:z.enum(['created','cancelled','rescheduled','completed','no_show']),version:z.number().int().positive(),at:z.iso.datetime({offset:true})}).strict()).max(50)}).strict();
export const businessCustomerQuerySchema=z.object({...actor,search:z.string().max(100).default(''),limit:z.number().int().min(1).max(50).default(50),offset:z.number().int().min(0).max(10000).default(0)}).strict();
export const businessCustomerPageSchema=z.object({customers:z.array(z.object({id:z.uuid(),name:nullableText,phone:nullableText,manual:z.boolean(),lastAppointment:z.iso.datetime({offset:true}),appointments:z.number().int().positive()}).strict()).max(50),nextOffset:z.number().int().nonnegative().nullable()}).strict();
const recoveryFree={expectedRecoveryToken:true,expectedActorId:true} as const;
export const managementIntentSchema=z.discriminatedUnion('operation',[
 z.object({operation:z.literal('manual'),payload:manualBookingSchema.omit(recoveryFree)}).strict(),
 z.object({operation:z.literal('cancel'),payload:cancelBookingSchema.omit(recoveryFree)}).strict(),
 z.object({operation:z.literal('reschedule'),payload:rescheduleBookingSchema.omit(recoveryFree)}).strict(),
 z.object({operation:z.literal('status'),payload:updateBookingStatusSchema.omit(recoveryFree)}).strict(),
 z.object({operation:z.literal('block'),payload:operationalExceptionSchema}).strict(),
]);
export const managementPrepareSchema=z.object({...actor,expectedToken:z.uuid().nullable(),intentId:z.uuid().optional(),intent:managementIntentSchema}).strict();
const managementResultSchema=z.union([bookingConfirmationSchema,z.object({blockId:z.uuid()}).strict()]);
export const managementRecoverySchema=z.object({state:z.enum(['empty','other_workspace','unresolved','recorded','retired']),token:z.uuid().nullable(),recoveryId:z.uuid().nullable(),intent:z.object({id:z.uuid(),operation:z.enum(['manual','cancel','reschedule','status','block']),createdAt:z.iso.datetime({offset:true}),result:managementResultSchema.nullable()}).strict().nullable()}).strict();
export const businessCalendarRequestSchema=z.discriminatedUnion('operation',[
 z.object({operation:z.literal('calendar'),query:businessCalendarQuerySchema}).strict(),
 z.object({operation:z.literal('detail'),...actor,id:z.uuid()}).strict(),
 z.object({operation:z.literal('customers'),query:businessCustomerQuerySchema}).strict(),
 z.object({operation:z.literal('inventory'),...actor}).strict(),
 z.object({operation:z.literal('search'),...actor,query:availabilityQuerySchema,id:z.uuid().nullable().default(null),version:z.number().int().positive().nullable().default(null)}).strict(),
 z.object({operation:z.literal('prepare'),input:managementPrepareSchema}).strict(),
 z.object({operation:z.literal('run'),...actor,id:z.uuid()}).strict(),
 z.object({operation:z.literal('inspect'),...actor,id:z.uuid().nullable().optional(),expectedToken:z.uuid().nullable().optional()}).strict(),
 z.object({operation:z.literal('acknowledge'),...actor,id:z.uuid()}).strict(),
 z.object({operation:z.literal('settle'),...actor,expectedToken:z.uuid().nullable()}).strict(),
]);
export type BusinessCalendarQuery=z.input<typeof businessCalendarQuerySchema>;
export type BusinessAppointment=z.infer<typeof businessAppointmentSchema>;
export type BusinessCalendarPage=z.infer<typeof businessCalendarPageSchema>;
export type BusinessAppointmentDetail=z.infer<typeof businessAppointmentDetailSchema>;
export type BusinessCustomerPage=z.infer<typeof businessCustomerPageSchema>;
export type ManagementIntent=z.input<typeof managementIntentSchema>;
export type ManagementRecovery=z.infer<typeof managementRecoverySchema>;
export type BusinessCalendarRequest=z.input<typeof businessCalendarRequestSchema>;
export {managementResultSchema};
