import {z} from 'zod';
const actor={expectedActorId:z.uuid()};
const page={limit:z.number().int().min(1).max(50).default(20),offset:z.number().int().min(0).max(10000).default(0)};
const search={search:z.string().max(100).default(''),status:z.string().max(30).default('')};
const date=z.iso.date();
const dates={dateFrom:date,dateTo:date};
const mutation={...actor,id:z.uuid(),reason:z.string().trim().min(1).max(500),requestId:z.uuid(),expectedState:z.string().min(1).max(30)};
function bounded(q:object){if(!('dateFrom' in q)||!('dateTo' in q))return true;const n=(Date.parse(String(q.dateTo))-Date.parse(String(q.dateFrom)))/86400000;return n>=0&&n<=92;}
export const adminCommandSchema=z.discriminatedUnion('operation',[
 z.object({...actor,operation:z.literal('access')}).strict(),
 z.object({...actor,...dates,operation:z.literal('dashboard')}).strict(),
 z.object({...actor,...page,...search,operation:z.enum(['businesses','reports','reviews','support','audit']),targetId:z.uuid().optional(),action:z.string().max(40).optional()}).strict(),
 z.object({...mutation,operation:z.literal('businessAction'),action:z.enum(['approve','reject','suspend','unpublish','restore'])}).strict(),
 z.object({...mutation,operation:z.literal('reviewAction'),status:z.enum(['visible','hidden'])}).strict(),
 z.object({...mutation,operation:z.literal('resolveReport')}).strict(),
 z.object({...mutation,operation:z.literal('supportAction'),status:z.enum(['processing','resolved','declined'])}).strict(),
]).refine(bounded,{message:'Date range must be ordered and at most 93 days'});
export const insightsCommandSchema=z.discriminatedUnion('operation',[
 z.object({...actor,...dates,operation:z.literal('metrics'),businessId:z.uuid(),locationId:z.uuid().optional(),staffId:z.uuid().optional()}).strict(),
 z.object({...actor,...page,operation:z.literal('customers'),businessId:z.uuid(),search:z.string().max(100).default('')}).strict(),
 z.object({...actor,...page,operation:z.literal('history'),businessId:z.uuid(),customerId:z.uuid()}).strict(),
]).refine(bounded,{message:'Date range must be ordered and at most 93 days'});
export type AdminCommand=z.infer<typeof adminCommandSchema>;
export type InsightsCommand=z.infer<typeof insightsCommandSchema>;
const count=z.number().int().nonnegative();const nullableText=z.string().nullable();
export const lifecycleSchema=z.object({total:count,confirmed:count,completed:count,cancelled:count,noShow:count,bookedValueCents:count,completedValueCents:count,cancellationRate:z.number().nullable(),noShowRate:z.number().nullable()}).strict();
export const auditRowSchema=z.object({id:z.uuid(),actorId:z.uuid(),action:z.string(),targetId:z.uuid(),previous:z.record(z.string(),z.string().nullable()),next:z.record(z.string(),z.string().nullable()),reason:z.string(),at:z.string(),requestId:z.uuid()}).strict();
export const businessAdminRowSchema=z.object({id:z.uuid(),name:z.string(),slug:z.string(),description:z.string(),status:z.string(),active:z.boolean(),contact:z.string(),locationsInfo:z.array(z.string()).max(20),servicesInfo:z.array(z.string()).max(20),staffInfo:z.array(z.string()).max(20),profileReady:z.boolean(),inventoryReady:z.boolean(),locations:count,services:count,staff:count,decisions:z.array(z.object({decision:z.string(),reason:z.string(),at:z.string()}).strict()).max(10)}).strict();
export const reviewAdminRowSchema=z.object({id:z.uuid(),businessId:z.uuid(),businessName:z.string(),rating:z.number(),body:z.string(),status:z.string(),reportCount:count,at:z.string()}).strict();
export const reportAdminRowSchema=z.object({id:z.uuid(),reviewId:z.uuid(),businessName:z.string(),body:z.string(),rating:z.number(),reviewStatus:z.string(),reason:z.string(),status:z.string(),at:z.string()}).strict();
export const supportAdminRowSchema=z.object({id:z.uuid(),kind:z.string(),status:z.string(),at:z.string()}).strict();
export const adminPageSchema=z.object({rows:z.array(z.union([businessAdminRowSchema,reviewAdminRowSchema,reportAdminRowSchema,supportAdminRowSchema,auditRowSchema])).max(50),nextOffset:count.nullable()}).strict();
export const adminDashboardSchema=z.object({eligibleBusinesses:count,publishedBusinesses:count,draftBusinesses:count,pendingBusinesses:count,suspendedBusinesses:count,activeCustomers:count,appointments:lifecycleSchema,pendingModeration:count,openReports:count,openSupport:count,notificationFailures:count,searchConversion:z.null(),aiSuccess:z.null()}).strict();
export const insightsMetricsSchema=z.object({from:z.string(),until:z.string(),summary:lifecycleSchema,repeatCustomers:count,customers:count,repeatCustomerRate:z.number().nullable(),utilization:z.object({rate:z.number().nullable(),availableMinutes:z.number().nullable(),occupiedMinutes:z.number().nullable(),reason:nullableText}).strict(),trends:z.array(z.object({date:z.string(),appointments:count}).strict()).max(93),services:z.array(z.object({id:z.uuid(),name:z.string(),appointments:count}).strict()).max(200),staff:z.array(z.object({id:z.uuid(),name:z.string()}).strict()).max(200),locations:z.array(z.object({id:z.uuid(),name:z.string()}).strict()).max(200)}).strict();
export const customerDirectorySchema=z.object({rows:z.array(z.object({id:z.uuid(),name:nullableText,appointments:count,lastAppointment:nullableText,upcoming:count,repeat:z.boolean()}).strict()).max(50),nextOffset:count.nullable()}).strict();
export const customerHistorySchema=z.object({rows:z.array(z.object({id:z.uuid(),startsAt:z.string(),status:z.string(),service:z.string(),staff:z.string()}).strict()).max(50),nextOffset:count.nullable()}).strict();
