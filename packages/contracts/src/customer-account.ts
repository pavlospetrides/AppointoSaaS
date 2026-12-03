import {z} from 'zod';
import {publicBusinessSchema} from './business.ts';
const text=z.string().max(2000);
export const accountPreferencesSchema=z.object({appearance:z.enum(['system','light','dark']),city:z.string().max(100),emailNotifications:z.boolean(),pushNotifications:z.boolean()}).strict();
export const accountProfileSchema=z.object({displayName:z.string().trim().min(1).max(120),locale:z.enum(['en','el']),preferences:accountPreferencesSchema}).strict();
export const reviewSchema=z.object({id:z.uuid(),rating:z.number().int().min(1).max(5),body:text,createdAt:z.string(),verifiedAppointment:z.literal(true),response:text.nullable(),responseAt:z.string().nullable()}).strict();
export const managedReviewSchema=reviewSchema.extend({status:z.enum(['visible','hidden','rejected','removed']),reportReasons:z.enum(['abuse','spam','personal_information','other']).array().max(4).optional()});
export const publicReviewPageSchema=z.object({average:z.number().min(1).max(5).nullable(),count:z.number().int().nonnegative(),reviews:reviewSchema.array().max(20),nextOffset:z.number().int().nullable()}).strict();
export const favoritePageSchema=z.object({favorites:z.array(z.object({businessId:z.uuid(),business:publicBusinessSchema.nullable()}).strict()).max(50),nextOffset:z.number().int().nullable()}).strict();
export const accountRequestPageSchema=z.object({requests:z.array(z.object({id:z.uuid(),kind:z.enum(['support','data_access','export','deletion']),status:z.enum(['received','processing','resolved','declined']),createdAt:z.string()}).strict()).max(50),nextOffset:z.number().int().nullable()}).strict();
const actor={expectedActorId:z.uuid()};const page={limit:z.number().int().min(1).max(50).optional(),offset:z.number().int().min(0).max(10000).optional()};
export const accountCommandSchema=z.discriminatedUnion('operation',[
 z.object({...actor,operation:z.literal('favoriteStatus'),businessId:z.uuid()}).strict(),
 z.object({...actor,...page,operation:z.literal('moderationReviews')}).strict(),
 z.object({...actor,...page,operation:z.literal('favorites')}).strict(),
 z.object({...actor,operation:z.literal('favorite'),businessId:z.uuid(),saved:z.boolean()}).strict(),
 z.object({...actor,operation:z.literal('profile')}).strict(),
 accountProfileSchema.extend({...actor,operation:z.literal('saveProfile')}),
 z.object({...actor,operation:z.literal('reviewEligibility'),appointmentId:z.uuid()}).strict(),
 z.object({...actor,operation:z.literal('review'),appointmentId:z.uuid(),rating:z.number().int().min(1).max(5),body:text}).strict(),
 z.object({...actor,...page,operation:z.literal('businessReviews'),businessId:z.uuid()}).strict(),
 z.object({...actor,operation:z.literal('respond'),reviewId:z.uuid(),body:text}).strict(),
 z.object({...actor,operation:z.literal('report'),reviewId:z.uuid(),reason:z.enum(['abuse','spam','personal_information','other'])}).strict(),
 z.object({...actor,operation:z.literal('moderate'),reviewId:z.uuid(),status:z.enum(['visible','hidden','rejected','removed']),reason:z.string().trim().min(1).max(500)}).strict(),
 z.object({...actor,...page,operation:z.literal('requests')}).strict(),
 z.object({...actor,operation:z.literal('request'),retryKey:z.uuid(),kind:z.enum(['support','data_access','export','deletion']),body:text}).strict(),
]);
export type AccountCommand=z.infer<typeof accountCommandSchema>;
export type AccountProfile=z.infer<typeof accountProfileSchema>;
export type Review=z.infer<typeof reviewSchema>;
export const accountAcceptedSchema=z.object({accepted:z.literal(true)}).strict();
export const reviewEligibilitySchema=z.object({eligible:z.boolean(),review:managedReviewSchema.nullable()}).strict();
export const businessReviewPageSchema=z.object({reviews:managedReviewSchema.array().max(50),nextOffset:z.number().int().nullable()}).strict();
