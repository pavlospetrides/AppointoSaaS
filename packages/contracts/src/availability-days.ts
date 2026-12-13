import {z} from 'zod';
/** A location/service scoped calendar projection; no private schedule or booking data. */
export const availabilityDaysQuerySchema=z.object({
 businessId:z.uuid(),locationId:z.uuid(),serviceId:z.uuid(),staffId:z.uuid().nullable().default(null),dateFrom:z.iso.date(),dateTo:z.iso.date(),
}).strict().refine(q=>q.dateFrom<=q.dateTo&&(Date.parse(q.dateTo)-Date.parse(q.dateFrom))/86400000<31,{message:'Day summaries support at most 31 dates'});
export type AvailabilityDaysQuery=z.input<typeof availabilityDaysQuerySchema>;
export const availabilityDayStateSchema=z.enum(['available','fully_booked','closed','unavailable','unknown']);
export type AvailabilityDayState=z.infer<typeof availabilityDayStateSchema>;
export const availabilityDaysSchema=z.object({
 serverNow:z.iso.datetime({offset:true}),timezone:z.literal('Europe/Nicosia'),days:z.array(z.object({date:z.iso.date(),state:availabilityDayStateSchema}).strict()).min(1).max(31),
}).strict();
export type AvailabilityDays=z.infer<typeof availabilityDaysSchema>;
