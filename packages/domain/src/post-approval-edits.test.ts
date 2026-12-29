import {it,expect} from 'vitest';
import {hasImmediateBusinessEdits} from './onboarding-profile';
import {ownerBusinessSchema,publicBusinessSchema} from '@rantelio/contracts';
import {fixtureBusiness} from '../../../tests/e2e/customer-booking-fixture';
it('keeps old installations and initial approval flows unchanged',()=>{
 expect(hasImmediateBusinessEdits({status:'published',editingEnabled:true})).toBe(false);
 expect(hasImmediateBusinessEdits({status:'pending',postApprovalEditsEnabled:true})).toBe(false);
 expect(hasImmediateBusinessEdits({status:'draft'})).toBe(false);
});
it('uses the authoritative capability without changing publication or verification state',()=>{
 const business={...fixtureBusiness,editingEnabled:true,postApprovalEditsEnabled:true};
 expect(ownerBusinessSchema.parse(business).postApprovalEditsEnabled).toBe(true);
 expect(hasImmediateBusinessEdits(business)).toBe(true);
 expect(business.status).toBe('published');expect(business.verificationState).toBe('unverified');
 expect(hasImmediateBusinessEdits({status:'suspended',editingEnabled:true,postApprovalEditsEnabled:true})).toBe(false);
 expect(hasImmediateBusinessEdits({...business,editingEnabled:false})).toBe(false);
 expect(publicBusinessSchema.safeParse(business).success).toBe(false);
});
