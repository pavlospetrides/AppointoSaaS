import {z} from 'zod';
const cents=z.number().int().min(0).max(100000000);
const instant=z.iso.datetime({offset:true}).refine(value=>Date.parse(value)%60000===0,'Minute precision required');
const key=z.string().min(8).max(128);
const creation={serviceId:z.uuid(),locationId:z.uuid(),startsAt:instant,staffId:z.uuid().nullable().default(null),expectedPriceCents:cents,idempotencyKey:key,expectedActorId:z.uuid().optional()};
const recovery={expectedRecoveryToken:z.uuid().nullable().optional()};
export const createBookingSchema=z.object({...creation,...recovery,source:z.enum(['web','mobile']).default('web'),expectedPolicy:z.lazy(()=>bookingPolicySchema).optional(),expectedDurationMinutes:z.number().int().min(1).max(720).optional(),expectedServiceName:z.string().min(1).max(160).optional()}).strict();
export const manualBookingSchema=z.object({...creation,...recovery,contactName:z.string().trim().min(1).max(120),contactPhone:z.string().trim().min(5).max(32),expectedPolicy:z.lazy(()=>bookingPolicySchema).optional(),expectedDurationMinutes:z.number().int().min(1).max(720).optional(),expectedServiceName:z.string().min(1).max(160).optional()}).strict();
const mutation={id:z.uuid(),expectedVersion:z.number().int().min(1).max(2147483647),idempotencyKey:key,expectedActorId:z.uuid().optional()};
export const cancelBookingSchema=z.object({...mutation,...recovery,reason:z.string().trim().max(300).nullable().default(null)}).strict();
export const rescheduleBookingSchema=z.object({...mutation,...recovery,startsAt:instant,staffId:z.uuid().nullable().default(null),expectedPriceCents:cents}).strict();
export const updateBookingStatusSchema=z.object({...mutation,...recovery,status:z.enum(['completed','no_show'])}).strict();
export const bookingPolicySchema=z.object({leadMinutes:z.number().int().min(0).max(43200),horizonDays:z.number().int().min(1).max(365),slotStepMinutes:z.number().int().min(5).max(60).refine(n=>60%n===0),cancellationCutoffMinutes:z.number().int().min(0).max(43200),policyVersion:z.number().int().nonnegative()}).strict();
export const bookingConfirmationSchema=z.object({
 id:z.uuid(),businessId:z.uuid(),locationId:z.uuid(),serviceId:z.uuid(),staffId:z.uuid(),status:z.enum(['confirmed','cancelled','completed','no_show']),source:z.enum(['web','mobile','manual']),
 startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}),priceCents:cents,durationMinutes:z.number().int().min(1).max(720),bufferBeforeMinutes:z.number().int().min(0).max(240),bufferAfterMinutes:z.number().int().min(0).max(240),
 serviceName:z.string().min(1).max(160),reference:z.uuid(),version:z.number().int().positive(),policy:bookingPolicySchema,
}).strict().refine(value=>Date.parse(value.endsAt)-Date.parse(value.startsAt)===value.durationMinutes*60000,'Invalid appointment duration');
export const bookingErrorCodeSchema=z.enum(['UNAUTHENTICATED','FORBIDDEN','VALIDATION','SLOT_TAKEN','PRICE_CHANGED','VERSION_CONFLICT','IDEMPOTENCY_CONFLICT','CANCELLATION_NOT_ALLOWED','INVALID_STATUS_TRANSITION','RATE_LIMITED','TEMPORARY_FAILURE']);
export type CreateBookingInput=z.input<typeof createBookingSchema>;
export type ManualBookingInput=z.input<typeof manualBookingSchema>;
export type CancelBookingInput=z.input<typeof cancelBookingSchema>;
export type RescheduleBookingInput=z.input<typeof rescheduleBookingSchema>;
export type UpdateBookingStatusInput=z.input<typeof updateBookingStatusSchema>;
export type BookingConfirmation=z.infer<typeof bookingConfirmationSchema>;
export type BookingErrorCode=z.infer<typeof bookingErrorCodeSchema>;
