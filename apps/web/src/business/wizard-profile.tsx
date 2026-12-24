'use client';
import {canEditBusiness} from '@rantelio/domain';
import Link from 'next/link';
import type {OwnerBusiness} from '@rantelio/contracts';
import {businessCopy} from './copy';


import {WizardLocation} from './wizard-location';
import {draftFromBusiness} from './form';
export function WizardProfile({step,business,categories,locale,disabled,save}:{step:number;business?:OwnerBusiness;categories:{id:string;name:{en:string;el:string}}[];locale:'en'|'el';disabled:boolean;save:(form:FormData)=>Promise<void>}){
 const c=businessCopy[locale],p=business?draftFromBusiness(business):null;
 if(business&&!canEditBusiness(business))return <section className="workspace-panel"><p role="note">{c.editNotice}</p><p>{business.name} · {business.location?.address}</p><Link className="button secondary" href={`/dashboard/${business.id}/profile`}>{locale==='el'?'Διαχείριση προφίλ και δημοσίευσης':'Manage profile and publication'}</Link></section>;
 if(step===2&&business)return <WizardLocation business={business} locale={locale} disabled={disabled} save={save}/>;
 return <>{business&&!canEditBusiness(business)&&<p role="note">{c.editNotice}</p>}<form className="settings-form" onSubmit={event=>{event.preventDefault();void save(new FormData(event.currentTarget));}}><fieldset disabled={disabled}>
 {step===1?<><label>{c.name}<input name="name" required maxLength={160} defaultValue={p?.name}/></label><label>{c.category}<select name="categoryId" required defaultValue={p?.categoryId}>{categories.map(cat=><option key={cat.id} value={cat.id}>{cat.name[locale]}</option>)}</select></label><label>{c.slug}<input name="slug" placeholder={locale==='el'?'????????????? ????????':'Created automatically'} minLength={3} maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" autoCapitalize="none" defaultValue={p?.slug.startsWith('pending-')?'':p?.slug}/></label><label>{c.description}<textarea name="description" maxLength={4000} defaultValue={p?.description}/></label><label>{c.phone}<input name="phone" type="tel" required minLength={6} maxLength={40} defaultValue={p?.phone}/></label><label>{c.email}<input name="email" type="email" maxLength={254} defaultValue={p?.email}/></label><label>{c.website}<input name="website" type="text" inputMode="url" maxLength={500} defaultValue={p?.website}/></label></>:<><label>{c.city}<input name="city" required maxLength={100} defaultValue={p?.location?.city}/></label><label>{c.district}<input name="district" required maxLength={100} defaultValue={p?.location?.district}/></label><label>{c.address}<input name="address" required maxLength={300} defaultValue={p?.location?.address}/></label><label>{c.latitude}<input name="latitude" type="number" step="any" min={-90} max={90} defaultValue={p?.location?.latitude??''}/></label><label>{c.longitude}<input name="longitude" type="number" step="any" min={-180} max={180} defaultValue={p?.location?.longitude??''}/></label><label>{c.timezone}<input readOnly value="Europe/Nicosia"/></label></>}
 <button className="button" type="submit">{c.save}</button></fieldset></form></>;
}
export {WizardReview} from './wizard-review';
