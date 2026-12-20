import { z } from 'zod';
const ids=z.array(z.uuid()).max(100).refine(values=>new Set(values).size===values.length);
const publicIds=z.array(z.uuid()).refine(values=>new Set(values).size===values.length);
export const operationalServiceSchema=z.object({name:z.string().trim().min(1).max(160),description:z.string().max(4000),categoryId:z.uuid(),priceCents:z.number().int().min(0).max(100000000),durationMinutes:z.number().int().min(1).max(720),bufferBeforeMinutes:z.number().int().min(0).max(240),bufferAfterMinutes:z.number().int().min(0).max(240),active:z.boolean(),locationIds:ids,staffIds:ids}).strict();
export const operationalStaffSchema=z.object({publicName:z.string().trim().min(1).max(120),active:z.boolean(),locationIds:ids,serviceIds:ids,userId:z.uuid().nullable().optional()}).strict();
export const weeklyIntervalSchema=z.object({weekday:z.number().int().min(0).max(6),start:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),end:z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/)}).strict().refine(value=>value.start!==value.end);
export type WeeklyInterval=z.infer<typeof weeklyIntervalSchema>;
export const operationalSettingsSchema=z.object({leadMinutes:z.number().int().min(0).max(43200),horizonDays:z.number().int().min(1).max(365),cancellationCutoffMinutes:z.number().int().min(0).max(43200),slotStepMinutes:z.number().int().min(5).max(60).refine(value=>60%value===0)}).strict().refine(value=>value.leadMinutes<value.horizonDays*1440);
const localTimestamp=z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
const offset=z.union([z.literal(120),z.literal(180)]).nullable();
export const operationalExceptionSchema=z.object({kind:z.enum(['location','staff']),targetId:z.uuid(),startsLocal:localTimestamp,endsLocal:localTimestamp,startOffset:offset,endOffset:offset,reason:z.string().max(1000)}).strict();
const id=z.uuid().nullable();
export const operationalMutationSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('service'),businessId:z.uuid(),id,definition:operationalServiceSchema}).strict(),
 z.object({action:z.literal('staff'),businessId:z.uuid(),id,definition:operationalStaffSchema}).strict(),
 z.object({action:z.literal('hours'),businessId:z.uuid(),locationId:z.uuid(),staffId:id,intervals:z.array(weeklyIntervalSchema).max(98)}).strict(),
 z.object({action:z.literal('exception'),businessId:z.uuid(),id,definition:operationalExceptionSchema}).strict(),
 z.object({action:z.literal('removeException'),businessId:z.uuid(),id:z.uuid(),kind:z.enum(['location','staff'])}).strict(),
 z.object({action:z.literal('settings'),businessId:z.uuid(),settings:operationalSettingsSchema}).strict(),
]);
export type OperationalMutation=z.infer<typeof operationalMutationSchema>;
const row={id:z.uuid(),business_id:z.uuid()};
const hours=z.object({...row,location_id:z.uuid(),weekday:z.number().int().min(0).max(6),local_start:z.string(),local_end:z.string()});
const exception=z.object({...row,starts_at:z.string(),ends_at:z.string(),reason:z.string()});
export const operationalWorkspaceSchema=z.object({
 role:z.enum(['owner','manager','staff']),
 services:z.array(z.object({...row,name:z.string(),description:z.string(),category_id:z.uuid(),price_cents:z.number().int(),duration_minutes:z.number().int(),buffer_before_minutes:z.number().int(),buffer_after_minutes:z.number().int(),active:z.boolean()})),
 staff:z.array(z.object({...row,public_name:z.string(),active:z.boolean(),user_id:z.uuid().nullable().optional()})),
 locations:z.array(z.object({...row,address:z.string(),city:z.string(),active:z.boolean()})),
 staffServices:z.array(z.object({staff_id:z.uuid(),service_id:z.uuid()})),staffLocations:z.array(z.object({staff_id:z.uuid(),location_id:z.uuid()})),serviceLocations:z.array(z.object({service_id:z.uuid(),location_id:z.uuid()})),
 locationHours:z.array(hours),staffHours:z.array(hours.extend({staff_id:z.uuid()})),closures:z.array(exception.extend({location_id:z.uuid()})),timeOff:z.array(exception.extend({staff_id:z.uuid()})),
 settings:z.object({lead_minutes:z.number().int(),horizon_days:z.number().int(),cancellation_cutoff_minutes:z.number().int(),slot_step_minutes:z.number().int(),policy_version:z.number().int()}).nullable(),
 members:z.array(z.object({userId:z.uuid(),name:z.string(),role:z.enum(['owner','manager','staff'])})),
 scheduleAuthorizations:z.array(z.object({locationId:z.uuid(),staffId:z.uuid(),intervals:z.array(weeklyIntervalSchema),mode:z.enum(['bookable','schedule-only','revoke'])})).optional(),
});
export type OperationalWorkspace=z.infer<typeof operationalWorkspaceSchema>;
export const publicServiceSchema=z.object({id:z.uuid(),name:z.string(),description:z.string(),categoryId:z.uuid(),priceCents:z.number().int().min(0).max(100000000),durationMinutes:z.number().int().min(1).max(720),locationIds:publicIds,staffIds:publicIds}).strict();
export const publicStaffSchema=z.object({id:z.uuid(),name:z.string(),serviceIds:publicIds,locationIds:publicIds}).strict();
