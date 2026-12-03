import {z} from 'zod';
import {availabilityOfferSchema} from './availability.ts';
const text=z.string().trim().min(1).max(100).nullable();
const time=z.string().regex(/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/);
export const aiFilterShape={service:text,category:text,city:text,district:text,
 dateFrom:z.iso.date().nullable(),dateTo:z.iso.date().nullable(),timeFrom:time.nullable(),timeTo:z.union([time,z.literal('24:00')]).nullable(),
 maxPriceCents:z.number().int().min(0).max(100000000).nullable(),businessId:z.uuid().nullable(),staffId:z.uuid().nullable(),serviceId:z.uuid().nullable(),categoryId:z.uuid().nullable(),
 sort:z.enum(['earliest','price']).nullable(),cursor:z.string().min(1).max(2048).nullable(),limit:z.number().int().min(1).max(10).nullable()};
export const aiFiltersSchema=z.object(aiFilterShape).strict().refine(q=>(q.dateFrom===null)===(q.dateTo===null)&&(!q.dateFrom||!q.dateTo||(q.dateFrom<=q.dateTo&&Date.parse(q.dateTo)-Date.parse(q.dateFrom)<7*86400000))&&(!q.timeFrom||!q.timeTo||q.timeFrom<q.timeTo),{message:'Invalid date/time range'});
export type AiFilters=z.infer<typeof aiFiltersSchema>;
export const aiRequestSchema=z.object({message:z.string().trim().min(1).max(1000),previousFilters:aiFiltersSchema.nullable().optional(),locale:z.enum(['el','en']).default('en'),conversationId:z.uuid().optional()}).strict();
export type AiRequest=z.infer<typeof aiRequestSchema>;
export const aiSearchPageSchema=z.object({offers:z.array(z.object({offer:availabilityOfferSchema,averageRating:z.number().min(1).max(5).nullable(),reviewCount:z.number().int().nonnegative()}).strict()).max(10),nextCursor:z.string().max(2048).nullable()}).strict();
export type AiSearchPage=z.infer<typeof aiSearchPageSchema>;
export const aiResultSchema=z.object({requestId:z.uuid(),status:z.enum(['results','clarification','no_results','unavailable']),appliedFilters:aiFiltersSchema.nullable(),message:z.string().max(500),offers:aiSearchPageSchema.shape.offers,nextCursor:z.string().max(2048).nullable()}).strict();
export type AiResult=z.infer<typeof aiResultSchema>;
