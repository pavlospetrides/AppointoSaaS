import {z} from 'zod';
import {operationalServiceSchema,operationalStaffSchema,operationalExceptionSchema,operationalSettingsSchema,operationalWorkspaceSchema} from './operations.ts';
import {ownerBusinessSchema} from './business.ts';
import {scheduleBatchSchema} from './business-setup.ts';
const base={businessId:z.uuid(),expectedActorId:z.uuid(),requestId:z.uuid(),id:z.uuid().nullable()};
export const onboardingOperationSchema=z.discriminatedUnion('action',[
 z.object({...base,action:z.literal('service'),definition:operationalServiceSchema}).strict(),
 z.object({...base,action:z.literal('staff'),definition:operationalStaffSchema}).strict(),
 z.object({...base,action:z.literal('exception'),definition:operationalExceptionSchema}).strict(),
 z.object({...base,id:z.null(),action:z.literal('settings'),definition:operationalSettingsSchema}).strict(),
 z.object({...base,id:z.null(),action:z.literal('schedules'),definition:z.object({targets:scheduleBatchSchema}).strict()}).strict(),
]);
export type OnboardingOperation=z.infer<typeof onboardingOperationSchema>;
export const onboardingReadinessSchema=z.object({profileReady:z.boolean(),configurationReady:z.boolean(),missing:z.array(z.enum(['profile','location','services','staff','assignments','locationHours','staffHours','settings']))}).strict();
export const onboardingSnapshotSchema=z.object({business:ownerBusinessSchema,workspace:operationalWorkspaceSchema,readiness:onboardingReadinessSchema});
export type OnboardingSnapshot=z.infer<typeof onboardingSnapshotSchema>;
export const onboardingResultSchema=z.union([z.object({id:z.uuid()}).strict(),z.object({policyVersion:z.number().int().positive()}).strict(),z.object({saved:z.number().int().positive()}).strict()]);
