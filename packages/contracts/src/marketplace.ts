import {z} from 'zod';
import {publicBusinessSchema} from './business.ts';
import {availabilityOfferSchema} from './availability.ts';
import {bookingPolicySchema} from './booking.ts';
const text=z.string().trim().max(100).default('');
const time=z.string().regex(/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/);
export const marketplaceQuerySchema=z.object({search:text,service:text,category:text,city:text,district:text,
 dateFrom:z.iso.date().nullable().default(null),dateTo:z.iso.date().nullable().default(null),
 timeFrom:time.default('00:00'),timeTo:z.union([time,z.literal('24:00')]).default('24:00'),
 maxPriceCents:z.number().int().min(0).max(100000000).nullable().default(null),
 originLatitude:z.number().min(-90).max(90).nullable().default(null),originLongitude:z.number().min(-180).max(180).nullable().default(null),
 availableOnly:z.boolean().default(false),sort:z.enum(['relevance','earliest','price','distance']).default('relevance'),
 limit:z.number().int().min(1).max(24).default(24),cursor:z.string().min(1).max(2048).nullable().default(null),
}).strict().refine(q=>(q.originLatitude===null)===(q.originLongitude===null)&&(q.sort!=='distance'||q.originLatitude!==null)&&(q.dateFrom===null)===(q.dateTo===null)&&(!q.dateFrom||!q.dateTo||(q.dateFrom<=q.dateTo&&Date.parse(q.dateTo)-Date.parse(q.dateFrom)<7*86400000))&&q.timeFrom<q.timeTo,{message:'Invalid coordinates or date/time range'});
export type MarketplaceQuery=z.input<typeof marketplaceQuerySchema>;
export const marketplaceResultSchema=z.object({business:publicBusinessSchema,
 service:z.object({id:z.uuid(),name:z.string(),priceCents:z.number().int().min(0),durationMinutes:z.number().int().positive()}).strict(),
 location:z.object({id:z.uuid(),address:z.string(),city:z.string(),district:z.string()}).strict(),
 offer:availabilityOfferSchema.nullable(),distanceMeters:z.number().int().min(0).nullable().default(null),
}).strict();
export const marketplacePageSchema=z.object({results:z.array(marketplaceResultSchema).max(24),nextCursor:z.string().max(2048).nullable(),state:z.enum(['results','no_businesses','no_slots'])}).strict();
export type MarketplacePage=z.infer<typeof marketplacePageSchema>;
export type MarketplaceResult=z.infer<typeof marketplaceResultSchema>;
export const marketplaceProfileSchema=z.object({policy:bookingPolicySchema,branches:z.array(z.object({id:z.uuid(),address:z.string(),city:z.string(),district:z.string(),hours:z.array(z.object({weekday:z.number().int(),opens:z.string(),closes:z.string()}).strict())}).strict())}).strict();
