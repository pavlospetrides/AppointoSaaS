import {z} from 'zod';
export const privacyPolicyVersion='2026-12-05' as const;
export const privacyCategories=['profile','consents','bookings','reviews','favorites','notifications','requests','memberships','invitations','usage'] as const;
export const privacyStateSchema=z.enum(['received','reviewing','approved','executing','completed','refused','blocked']);
const actor={expectedActorId:z.uuid()};
export const privacyCommandSchema=z.discriminatedUnion('operation',[
 z.object({...actor,operation:z.literal('completeExport'),requestId:z.uuid()}).strict(),
 z.object({...actor,operation:z.literal('requests'),offset:z.number().int().min(0).max(10000).default(0)}).strict(),
 z.object({...actor,operation:z.literal('submit'),kind:z.enum(['data_access','export','deletion']),retryKey:z.uuid(),confirmation:z.literal(true),policyVersion:z.literal(privacyPolicyVersion)}).strict(),
 z.object({...actor,operation:z.literal('export'),requestId:z.uuid(),category:z.enum(privacyCategories),offset:z.number().int().min(0).max(10000).default(0)}).strict(),
 z.object({...actor,operation:z.literal('acknowledge'),policyVersion:z.literal(privacyPolicyVersion),confirmation:z.literal(true),retryKey:z.uuid()}).strict(),
]);
const review={...actor,requestId:z.uuid(),expectedState:privacyStateSchema,reason:z.string().trim().min(1).max(500),correlationId:z.uuid(),confirmation:z.literal(true)};
export const privacyAdminCommandSchema=z.discriminatedUnion('operation',[
 z.object({...actor,operation:z.literal('queue'),offset:z.number().int().min(0).max(10000).default(0)}).strict(),
 z.object({...review,operation:z.literal('review'),action:z.enum(['review','approve','refuse'])}).strict(),
 z.object({...review,operation:z.literal('executeDeletion')}).strict(),
 z.object({...actor,operation:z.literal('retentionDryRun')}).strict(),
]);
export const privacyRequestSchema=z.object({id:z.uuid(),kind:z.enum(['data_access','export','deletion']),state:privacyStateSchema,reason:z.string().max(500),createdAt:z.string(),expiresAt:z.string().nullable()}).strict();
export const privacyRequestPageSchema=z.object({requests:privacyRequestSchema.array().max(20),nextOffset:z.number().int().nonnegative().nullable()}).strict();
export const privacyExportPageSchema=z.object({format:z.literal('rantelio-personal-data-v1'),category:z.enum(privacyCategories),generatedAt:z.string(),expiresAt:z.string(),rows:z.array(z.record(z.string(),z.unknown())).max(100),nextOffset:z.number().int().nonnegative().nullable()}).strict();
export const privacyAcceptedSchema=z.object({accepted:z.literal(true),requestId:z.uuid().optional(),state:privacyStateSchema.optional()}).strict();
export type PrivacyCommand=z.infer<typeof privacyCommandSchema>;
export type PrivacyAdminCommand=z.infer<typeof privacyAdminCommandSchema>;

export const privacyDeletionSchema=z.object({requestId:z.uuid(),state:z.literal('executing'),executionId:z.uuid(),targetUserId:z.uuid()}).strict();
export const privacyRetentionSchema=z.object({enabled:z.literal(false),counts:z.record(z.string(),z.number().int().nonnegative())}).strict();
