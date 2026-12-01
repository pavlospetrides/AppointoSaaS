import { z } from 'zod';
const date=z.iso.date();
const time=z.string().regex(/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/);
export const availabilityQuerySchema=z.object({
 dateFrom:date,dateTo:date,timeFrom:time.default('00:00'),timeTo:z.union([time,z.literal('24:00')]).default('24:00'),
 city:z.string().trim().min(1).max(100).nullable().default(null),district:z.string().trim().min(1).max(100).nullable().default(null),
 categoryId:z.uuid().nullable().default(null),serviceId:z.uuid().nullable().default(null),businessId:z.uuid().nullable().default(null),locationId:z.uuid().nullable().default(null),staffId:z.uuid().nullable().default(null),
 maxPriceCents:z.number().int().min(0).max(100000000).nullable().default(null),sort:z.enum(['earliest','price']).default('earliest'),limit:z.number().int().min(1).max(50).default(20),cursor:z.string().min(1).max(2048).nullable().default(null),
}).strict().refine(q=>q.dateFrom<=q.dateTo&&(Date.parse(q.dateTo)-Date.parse(q.dateFrom))/86400000<7&&q.timeFrom<q.timeTo,{message:'Invalid date/time range'});
export type AvailabilityQuery=z.input<typeof availabilityQuerySchema>;
export const availabilityOfferSchema=z.object({
 businessId:z.uuid(),businessSlug:z.string(),businessName:z.string(),locationId:z.uuid(),city:z.string(),district:z.string(),serviceId:z.uuid(),serviceName:z.string(),staffId:z.uuid(),staffPublicName:z.string(),
 startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}),localStart:z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),timezone:z.literal('Europe/Nicosia'),utcOffsetMinutes:z.union([z.literal(120),z.literal(180)]),priceCents:z.number().int().min(0).max(100000000),durationMinutes:z.number().int().min(1).max(720),
}).strict().refine(o=>Date.parse(o.endsAt)-Date.parse(o.startsAt)===o.durationMinutes*60000,{message:'Invalid slot duration'});
export const availabilityPageSchema=z.object({offers:z.array(availabilityOfferSchema).max(50),nextCursor:z.string().min(1).max(2048).nullable()}).strict();
export type AvailabilityOffer=z.infer<typeof availabilityOfferSchema>;
export type AvailabilityPage=z.infer<typeof availabilityPageSchema>;
