import { z } from 'zod';
import { publicServiceSchema,publicStaffSchema } from './operations.ts';

export const businessSlugSchema=z.string().min(3).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const contactPhone=z.string().trim().max(40).refine(v=>v==='' || /^\+?[0-9 ()-]{6,40}$/.test(v));
const contactEmail=z.union([z.literal(''),z.email().max(254)]);
const contactWebsite=z.union([z.literal(''),z.url({protocol:/^https?$/}).max(500).regex(/^https?:\/\/[^\s/@\\?#]+(?:[/?#][^\s\\]*)?$/)]);
export const businessLocationSchema=z.object({
  address:z.string().trim().min(1).max(300),city:z.string().trim().min(1).max(100),district:z.string().trim().min(1).max(100),
  latitude:z.number().min(-90).max(90).nullable(),longitude:z.number().min(-180).max(180).nullable(),timezone:z.literal('Europe/Nicosia'),
}).refine(v=>(v.latitude===null)===(v.longitude===null),{message:'Coordinates must be supplied together'});
export const businessDraftSchema=z.object({
  name:z.string().trim().min(1).max(160),slug:businessSlugSchema,description:z.string().max(4000),categoryId:z.uuid(),
  phone:contactPhone,email:contactEmail,website:contactWebsite,location:businessLocationSchema.nullable(),
}).strict();
export type BusinessDraft=z.infer<typeof businessDraftSchema>;
export const businessMediaSchema=z.object({id:z.uuid(),kind:z.enum(['logo','cover','gallery','professional']),staffId:z.uuid().nullable().optional(),approved:z.boolean().optional()}).strict();
const businessShape={
  reviewCount:z.number().int().nonnegative().default(0),averageRating:z.number().min(1).max(5).nullable().default(null),
  id:z.uuid(),slug:businessSlugSchema,name:z.string(),description:z.string(),categoryId:z.uuid(),categorySlug:z.string(),
  categoryName:z.object({en:z.string(),el:z.string()}),publicContact:z.object({phone:z.string(),email:z.string(),website:z.string()}).strict(),
  verificationState:z.enum(['unverified','pending','verified','rejected']),
  location:businessLocationSchema.and(z.object({id:z.uuid()})).nullable(),media:z.array(businessMediaSchema),
  services:z.array(publicServiceSchema).default([]),staff:z.array(publicStaffSchema).default([]),
};
export const publicBusinessSchema=z.object({...businessShape,status:z.literal('published')}).strict();
export const ownerBusinessSchema=z.object({...businessShape,status:z.enum(['draft','pending','published','suspended']),editingEnabled:z.boolean().optional(),postApprovalEditsEnabled:z.boolean().optional(),pendingProfileRevision:z.uuid().optional()}).strict();
export type PublicBusiness=z.infer<typeof publicBusinessSchema>;
export type OwnerBusiness=z.infer<typeof ownerBusinessSchema>;
export const catalogueQuerySchema=z.object({search:z.string().trim().max(100).default(''),city:z.string().trim().max(100).default(''),category:z.string().max(80).default(''),limit:z.number().int().min(1).max(100).default(24),offset:z.number().int().min(0).max(10000).default(0)});
export type CatalogueQuery=z.input<typeof catalogueQuerySchema>;
export const publicCategorySchema=z.object({id:z.uuid(),slug:z.string(),name:z.object({en:z.string(),el:z.string()})}).strict();

// RPC contract: list_public_businesses(search_text,city_filter,category_filter,page_limit,page_offset) -> JSON array;
// get_public_business(business_slug), get_owner_business(business uuid) -> JSON object/null;
// save_business_profile(business uuid,profile jsonb BusinessDraft), request_business_publication(business uuid),
// unpublish_business(business uuid); list_public_categories() -> publicCategorySchema[].
// get_business_media(media uuid) -> {objectPath,mimeType} for eligible public or live owner; never signed URLs.
// reserve_business_media_upload and commit_business_media take business, actor,
// actor_session, media, kind, object_path, mime_type and byte_size.
// remove_business_media takes business, actor, actor_session and media. These RPCs
// are service-only and repeat live owner and session checks.
