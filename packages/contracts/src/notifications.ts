import {z} from 'zod';
export const notificationKindSchema=z.enum(['created','cancelled','rescheduled','completed','no_show','reminder']);
export const notificationSchema=z.object({id:z.uuid(),appointmentId:z.uuid(),businessId:z.uuid().nullable(),kind:notificationKindSchema,createdAt:z.iso.datetime({offset:true}),read:z.boolean()}).strict();
export const notificationPageSchema=z.object({items:z.array(notificationSchema).max(50),unread:z.number().int().nonnegative(),nextOffset:z.number().int().min(0).max(10000).nullable()}).strict();
const actor={expectedActorId:z.uuid()};const business={businessId:z.uuid().optional()};
export const notificationCommandSchema=z.discriminatedUnion('operation',[
 z.object({...actor,...business,operation:z.literal('inbox'),limit:z.number().int().min(1).max(50).optional(),offset:z.number().int().min(0).max(10000).optional()}).strict(),
 z.object({...actor,operation:z.literal('read'),id:z.uuid(),read:z.boolean()}).strict(),
 z.object({...actor,...business,operation:z.literal('readAll')}).strict(),
 z.object({...actor,operation:z.literal('resolve'),id:z.uuid()}).strict(),
 z.object({...actor,operation:z.literal('registerDevice'),installationId:z.uuid(),token:z.string().regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{1,200}\]$/),platform:z.enum(['ios','android'])}).strict(),
 z.object({...actor,operation:z.literal('removeDevice'),installationId:z.uuid()}).strict(),
]);
export const notificationResolvedSchema=z.object({appointmentId:z.uuid(),businessId:z.uuid().nullable()}).strict();
export const notificationAcceptedSchema=z.object({accepted:z.literal(true)}).strict();
export type NotificationCommand=z.infer<typeof notificationCommandSchema>;
export type NotificationPage=z.infer<typeof notificationPageSchema>;
export type Notification=z.infer<typeof notificationSchema>;
