import {businessDraftSchema} from '@rantelio/contracts';
import type {BusinessDraft,OnboardingSnapshot} from '@rantelio/contracts';

export class OnboardingValidationError extends Error {
 override name='OnboardingValidationError';
 constructor(readonly field:string,message:string){super(message);}
}
/** Schema capability keeps old installations read-only until review support exists. */
export function canEditBusiness(business:{status:string;editingEnabled?:boolean}):boolean{
 return business.status==='draft'||business.status==='published'&&business.editingEnabled===true;
}
/** Authoritative installation/approval capability; never infer approval from a badge or client mode. */
export function hasImmediateBusinessEdits(business:{status:string;editingEnabled?:boolean;postApprovalEditsEnabled?:boolean}):boolean{
 return canEditBusiness(business)&&business.postApprovalEditsEnabled===true;
}
// Installed locations.latitude/longitude are numeric(9,6); PostgreSQL rounds ties away from zero.
const coordinate=(value:number|null|undefined)=>{if(typeof value!=='number')return value;const scaled=Math.abs(value)*1e6;return Math.sign(value)*Math.round(scaled+Number.EPSILON*Math.max(1,scaled))/1e6;};
export function publicSlug(name:string,businessId:string):string{
 const base=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40).replace(/-$/,'')||'business';
 return `${base==='pending'||base.startsWith('pending-')?'business':base}-${businessId.replace(/-/g,'')}`;
}
export function profileFieldError(field:string,locale:'en'|'el'):string{
 const messages:Record<string,[string,string]>={name:['Business name: enter a name.','Όνομα επιχείρησης: συμπληρώστε όνομα.'],slug:['Business link name: use 3–80 lowercase letters, digits and single hyphens; pending- is reserved.','Σύνδεσμος επιχείρησης: 3–80 λατινικά πεζά, ψηφία και μονές παύλες. Το pending- είναι δεσμευμένο.'],categoryId:['Category: choose a category.','Κατηγορία: επιλέξτε κατηγορία.'],description:['Description: use at most 4,000 characters.','Περιγραφή: έως 4.000 χαρακτήρες.'],phone:['Public phone: enter a valid phone number.','Δημόσιο τηλέφωνο: προσθέστε έγκυρο αριθμό.'],email:['Public email: enter a valid email address, or leave it empty.','Δημόσιο email: συμπληρώστε έγκυρο email ή αφήστε το κενό.'],website:['Website: enter a valid http(s) link, or leave it empty.','Ιστότοπος: προσθέστε έγκυρο σύνδεσμο http(s) ή αφήστε το κενό.'],address:['Address: enter your street address.','Διεύθυνση: συμπληρώστε την οδό.'],city:['City: enter your city.','Πόλη: συμπληρώστε την πόλη.'],district:['District: enter your district.','Επαρχία: συμπληρώστε την επαρχία.']};
 return messages[field]?.[locale==='el'?1:0]??(locale==='el'?`${field}: ελέγξτε την τιμή.`:`${field}: check this value.`);
}
export function prepareProfile(draft:BusinessDraft,businessId:string,locale:'en'|'el'='en'):BusinessDraft{
 const raw=draft.website.trim(),website=raw&&!/^[a-z][a-z0-9+.-]*:/i.test(raw)?`https://${raw}`:raw;
 const result=businessDraftSchema.safeParse({...draft,slug:draft.slug.startsWith('pending-')?publicSlug(draft.name,businessId):draft.slug.trim(),email:draft.email.trim(),phone:draft.phone.trim(),website});
 if(!result.success){const issue=result.error.issues[0]!,field=String(issue.path.at(-1)??'name');throw new OnboardingValidationError(field,profileFieldError(field,locale));}
 if(result.data.phone&&result.data.phone.replace(/\D/g,'').length<6)throw new OnboardingValidationError('phone',profileFieldError('phone',locale));
 if(result.data.slug.startsWith('pending-'))throw new OnboardingValidationError('slug',profileFieldError('slug',locale));
 if(website){try{const host=website.split(/[/?#]/)[2]??'';if(!host.includes('.')||/[\\\s]/.test(website))throw Error();}catch{throw new OnboardingValidationError('website',profileFieldError('website',locale));}}
 return {...result.data,location:result.data.location?{...result.data.location,latitude:coordinate(result.data.location.latitude)!,longitude:coordinate(result.data.location.longitude)!}:null};
}
export function profileSaveMatches(expected:BusinessDraft,actual:BusinessDraft):string|null{
 for(const key of ['name','slug','description','categoryId','phone','email','website'] as const)if(expected[key]!==actual[key])return key;
 if(expected.location)for(const key of ['address','city','district','latitude','longitude','timezone'] as const){const a=expected.location[key],b=actual.location?.[key];if(key==='latitude'||key==='longitude'){if(coordinate(a as number|null)!==coordinate(b as number|null|undefined))return key;}else if(a!==b)return key;}
 return null;
}
export type ReviewRequirement={field:string;step:number;message:string};
export function reviewRequirements(snapshot:OnboardingSnapshot,locale:'en'|'el'):ReviewRequirement[]{
 const {business:b,readiness:r}=snapshot,el=locale==='el',issues:ReviewRequirement[]=[];
 const add=(field:string,step:number,en:string,gr:string)=>issues.push({field,step,message:el?gr:en});
 if(!b.name.trim())add('name',1,'Add a business name.','Προσθέστε όνομα επιχείρησης.');
 if(!b.categoryId)add('categoryId',1,'Choose a category.','Επιλέξτε κατηγορία.');
 if(b.slug.startsWith('pending-'))add('slug',1,'Save business details to create your public business link.','Αποθηκεύστε τα στοιχεία για να δημιουργηθεί ο δημόσιος σύνδεσμος.');
 if(!r.profileReady&&b.description.trim().length<20)add('description',1,'Add a description of at least 20 characters (current approval requirement).','Προσθέστε περιγραφή τουλάχιστον 20 χαρακτήρων (ισχύων κανόνας έγκρισης).');
 if(b.publicContact.phone.replace(/\D/g,'').length<6)add('phone',1,'Add a valid public phone so customers can contact the business.','Προσθέστε έγκυρο δημόσιο τηλέφωνο για επικοινωνία πελατών.');
 const labels:Record<string,[number,string,string]>={location:[2,'Save an active business address.','Αποθηκεύστε ενεργή διεύθυνση.'],services:[3,'Add an active bookable service.','Προσθέστε ενεργή υπηρεσία.'],staff:[4,'Add an active professional.','Προσθέστε ενεργό επαγγελματία.'],assignments:[4,'Assign a professional to a service at the same location.','Αντιστοιχίστε επαγγελματία και υπηρεσία στην ίδια τοποθεσία.'],locationHours:[5,'Save business opening hours.','Αποθηκεύστε ώρες λειτουργίας.'],staffHours:[5,'Save overlapping business/professional hours long enough for a service and its buffers.','Αποθηκεύστε κοινό ωράριο επιχείρησης και επαγγελματία με αρκετό χρόνο για υπηρεσία και διαλείμματα.'],settings:[6,'Save booking preferences.','Αποθηκεύστε προτιμήσεις κρατήσεων.']};
 for(const key of r.missing){const entry=labels[key];if(entry)add(key,entry[0],entry[1],entry[2]);}
 if(!r.profileReady&&!issues.some(i=>i.step===1||i.step===2))add('profile',1,'The server requires attention to the business profile. Check its active state and contact details.','Ο διακομιστής απαιτεί έλεγχο του προφίλ, της ενεργής κατάστασης και των στοιχείων επικοινωνίας.');
 return issues;
}
