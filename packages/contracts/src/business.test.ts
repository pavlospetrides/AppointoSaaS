import { describe,it,expect } from 'vitest';
import { businessDraftSchema,catalogueQuerySchema,publicBusinessSchema } from './business';
describe('Stage 0.4 public contracts',()=>{
  it('rejects unsafe slugs, contact URLs and mismatched coordinates',()=>{
    const base={name:'Fictional studio',slug:'fictional-studio',description:'',categoryId:'20000000-0000-4000-8000-000000000001',phone:'',email:'',website:'',location:null};
    expect(businessDraftSchema.safeParse(base).success).toBe(true);
    expect(businessDraftSchema.safeParse({...base,slug:'../secret'}).success).toBe(false);
    expect(businessDraftSchema.safeParse({...base,website:'javascript:alert(1)'}).success).toBe(false);
    expect(businessDraftSchema.safeParse({...base,location:{address:'Street 1',city:'Limassol',district:'Limassol',latitude:34,longitude:null,timezone:'Europe/Nicosia'}}).success).toBe(false);
  });
  it('bounds pagination and excludes unknown public fields',()=>{
    expect(catalogueQuerySchema.safeParse({limit:101}).success).toBe(false);
    expect(catalogueQuerySchema.safeParse({search:'x'.repeat(101)}).success).toBe(false);
    expect(publicBusinessSchema.safeParse({status:'draft',ownerId:'private'}).success).toBe(false);
  });
});
