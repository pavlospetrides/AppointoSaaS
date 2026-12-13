import {z} from 'zod';
import {publicCategorySchema} from './business.ts';

// Metadata is authoritative in the database, never inferred from live inventory.
export const platformCategoryIconSchema=z.enum(['barber','salon','beauty','nails','massage','nutrition','fitness','dental','physio','wellness','learning','pets','services','hair']);
export const platformCategorySchema=publicCategorySchema.extend({
 icon:platformCategoryIconSchema,displayOrder:z.number().int().positive(),legacy:z.boolean(),
}).strict();
export type PlatformCategory=z.infer<typeof platformCategorySchema>;
export type PlatformCategoryIcon=z.infer<typeof platformCategoryIconSchema>;
