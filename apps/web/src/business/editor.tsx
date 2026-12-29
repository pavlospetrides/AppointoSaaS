'use client';
import {businessEditCopy} from '@rantelio/i18n';
import {notifySuccess} from '@rantelio/api-client/feedback';
import {businessEditorReturn,canEditBusiness,hasImmediateBusinessEdits,prepareProfile,profileSaveMatches} from '@rantelio/domain';
import { useCallback,useEffect,useRef,useState } from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ownerBusinessSchema,publicCategorySchema } from '@rantelio/contracts';
import type { OwnerBusiness,BusinessDraft } from '@rantelio/contracts';
import { Header,Footer } from '../components/ui';
import { usePreview } from '../components/preview-context';
import { useAuth } from '../auth/client';
import {uploadBrowserPhoto} from './browser-photo-operation';
import {prepareBrowserPhoto} from './prepare-browser-photo';
import {WizardLogo} from './wizard-logo';
import { businessCopy } from './copy';
import { draftFromBusiness,profileFromForm,publicationProgress } from './form';
type Category={id:string;slug:string;name:{en:string;el:string}};
export function BusinessEditor({businessId,photosOnly=false}:{businessId:string;photosOnly?:boolean}){
  const router=useRouter();const leave=()=>router.replace(`${businessEditorReturn(businessId,new URL(window.location.href).searchParams.get('returnTo'),'web')}?saved=${photosOnly?'photos':'profile'}`);
  const {locale,t}=usePreview();const copy=businessCopy[locale];const {access,refresh}=useAuth();
  const [ready,setReady]=useState(false);const [business,setBusiness]=useState<OwnerBusiness|null>(null);const [categories,setCategories]=useState<Category[]>([]);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [version,setVersion]=useState(0);
  const load=useCallback(async(signal?:AbortSignal,expected?:BusinessDraft)=>{
    const response=await fetch(`/api/business-profile?businessId=${encodeURIComponent(businessId)}`,{cache:'no-store',...(signal?{signal}:{})});const data=await response.json();if(!response.ok)throw new Error(data.error??'TEMPORARY_FAILURE');
    const record=ownerBusinessSchema.parse(data.business);const groups=publicCategorySchema.array().parse(data.categories);
    if(expected&&profileSaveMatches(expected,draftFromBusiness(record)))throw Error('RECONCILIATION');if(!signal?.aborted){setReady(data.readiness?.profileReady===true&&data.readiness?.configurationReady===true);setBusiness(record);setCategories(groups);setVersion(value=>value+1);setLoading(false);}
    return record;
  },[businessId]);
  useEffect(()=>{const controller=new AbortController();queueMicrotask(()=>{if(!controller.signal.aborted)void load(controller.signal).catch(()=>{if(!controller.signal.aborted){setBusiness(null);setLoading(false);setMessage('network');}});});return()=>controller.abort();},[load]);
  async function mutate(action:'save'|'request'|'unpublish',form?:FormData){
    setBusy(true);setMessage('');
    try{
      let profile;try{if(form)profile=prepareProfile(profileFromForm(form,Boolean(business?.location)),businessId,locale);}catch{setMessage('invalid');return;}
      const response=await fetch('/api/business-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({businessId,action,...(profile?{profile}:{})}),cache:'no-store'});const data=await response.json();
      if(!response.ok)throw new Error(data.error);
      const persisted=await load(undefined,profile);if(action==='request'&&persisted.status!=='pending'||action==='unpublish'&&persisted.status==='published')throw Error('VALIDATION');await refresh();setMessage(action==='save'?'saved':action==='request'?'requestSaved':'unpublished');notifySuccess(action==='request'?'requestSubmitted':'changesSaved',{actor:access?.profile.id});if(action==='save')leave();
    }catch(error){setMessage(error instanceof Error&&error.message==='SLUG_TAKEN'?'slugTaken':error instanceof Error&&error.message==='VALIDATION'?'invalid':error instanceof Error&&error.message==='FORBIDDEN'?'forbidden':'network');}finally{setBusy(false);}
  }
  const imageLock=useRef(false);const [photoBusy,setPhotoBusy]=useState(false);
  async function imageAction(form:FormData|undefined,mediaId?:string){
    if(imageLock.current)return;imageLock.current=true;setPhotoBusy(true);setMessage('');
    try{
      const actor=access?.profile.id;if(!actor)throw Error('FORBIDDEN');let confirmedId=mediaId;
      if(form){
       const selected=form.get('file'),kind=form.get('kind');if(!(selected instanceof File)||kind!=='logo'&&kind!=='gallery')throw Error('INVALID_IMAGE');
       const photo=await prepareBrowserPhoto(selected);
       confirmedId=await uploadBrowserPhoto({actor,business:businessId,kind,photo,read:async()=>(await load()).media,required:(process.env.NEXT_PUBLIC_APP_ENV??'development')!=='development'||process.env.NEXT_PUBLIC_MEDIA_RECOVERY_REQUIRED==='true'});
      }else{
       const response=await fetch('/api/business-media',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({businessId,mediaId,expectedActorId:actor}),cache:'no-store',signal:AbortSignal.timeout(30000)});
       if(!response.ok)throw Error('IMAGE');if((await load()).media.some(media=>media.id===mediaId))throw Error('PENDING');
      }
      setMessage('saved');notifySuccess(form?'photoSaved':'photoRemoved',{actor,key:confirmedId});
    }catch{setMessage('mediaError');}finally{imageLock.current=false;setPhotoBusy(false);}
  }
  const editable=Boolean(business&&canEditBusiness(business));const draft=business?draftFromBusiness(business):null;
  const progress=business?publicationProgress(business):0;
  return <><Header /><main id="main" className="page-container"><div className="page-heading"><h1>{copy.profile}</h1><nav aria-label={copy.businesses} className="row wrap">{access?.memberships.map(member=><Link aria-current={member.businessId===businessId?'page':undefined} href={`/dashboard/${member.businessId}/profile`} key={member.businessId}>{member.businessName}</Link>)}</nav></div>
    <nav className="category-tabs" aria-label={t.workspace}>{(['calendar','services','staff','customers','analytics','profile','settings'] as const).map(section=><Link key={section} className="button secondary" href={`/dashboard/${businessId}/${section}`}>{t[section==='profile'?'businessProfile':section]}</Link>)}</nav>
    {loading?<p role="status">{copy.loading}</p>:!business?<section className="state-panel" role="alert"><p>{copy.network}</p><button className="button" onClick={()=>{setLoading(true);void load().catch(()=>{setLoading(false);setMessage('network');});}}>{copy.retry}</button></section>:<>
      <div className="row wrap"><strong className="status-tag">{copy[business.status]}</strong><span>{copy.progress}: {progress}/4 {copy.complete}</span><Link href={`/dashboard/${businessId}/preview`}>{copy.previewProfile}</Link>{business.status==='published'&&<Link href={`/book/${business.slug}`}>{copy.publicUrl}</Link>}</div>
      <p>{hasImmediateBusinessEdits(business)?businessEditCopy[locale].immediate:copy.publicationNotice}</p>{business.pendingProfileRevision&&hasImmediateBusinessEdits(business)&&<p role="note">{businessEditCopy[locale].draft}</p>}{!editable&&<p role="note">{copy.editNotice}</p>}
      {!photosOnly&&<form className="settings-form business-profile-form" key={version} onSubmit={event=>{event.preventDefault();void mutate('save',new FormData(event.currentTarget));}}>
        <fieldset disabled={!editable||busy}><legend>{copy.required}</legend>
          <label>{copy.name}<input name="name" required maxLength={160} defaultValue={draft?.name} /></label>
          <label>{copy.slug}<input name="slug" required minLength={3} maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={draft?.slug} autoCapitalize="none" /></label>
          <label>{copy.description}<textarea name="description" maxLength={4000} rows={5} defaultValue={draft?.description} aria-describedby="description-hint" /></label><p className="small muted" id="description-hint">{copy.descriptionHint}</p>
          <label>{copy.category}<select name="categoryId" defaultValue={draft?.categoryId}>{categories.map(item=><option key={item.id} value={item.id}>{item.name[locale]}</option>)}</select></label>
          <label>{copy.phone}<input name="phone" type="tel" maxLength={40} defaultValue={draft?.phone} /></label>
          <label>{copy.email}<input name="email" type="email" maxLength={254} defaultValue={draft?.email} /></label>
          <label>{copy.website}<input name="website" type="url" maxLength={500} defaultValue={draft?.website} /></label>
          <h2>{copy.initialLocation}</h2><p>{business.location?copy.existingLocation:copy.optionalLocation}</p>
          <label>{copy.address}<input name="address" required={Boolean(business.location)} maxLength={300} defaultValue={draft?.location?.address} /></label>
          <label>{copy.city}<input name="city" required={Boolean(business.location)} maxLength={100} defaultValue={draft?.location?.city} /></label>
          <label>{copy.district}<input name="district" required={Boolean(business.location)} maxLength={100} defaultValue={draft?.location?.district} /></label>
          <label>{copy.latitude}<input name="latitude" type="number" step="any" min={-90} max={90} defaultValue={draft?.location?.latitude??''} /></label>
          <label>{copy.longitude}<input name="longitude" type="number" step="any" min={-180} max={180} defaultValue={draft?.location?.longitude??''} /></label>
          <label>{copy.timezone}<input readOnly value="Europe/Nicosia" /></label>
          {editable&&<button className="button" type="submit">{copy.save}</button>}
        </fieldset>
      </form>}
      <WizardLogo key={`${business.id}.cover`} kind="cover" business={business} locale={locale} refresh={load}/><section className="workspace-panel"><h2>{copy.gallery}</h2><p>{copy.imageRules}</p><div className="business-gallery">{business.media.filter(media=>media.kind!=='professional'&&media.kind!=='cover').map(media=><figure key={media.id}><Image unoptimized src={`/api/business-media/${media.id}`} alt={copy[media.kind as 'logo'|'cover'|'gallery']} width={300} height={200} /><figcaption>{copy[media.kind as 'logo'|'cover'|'gallery']}</figcaption><button className="button secondary" disabled={!editable||photoBusy} onClick={()=>void imageAction(undefined,media.id)}>{copy.remove}</button></figure>)}</div>
        <form className="settings-form" onSubmit={event=>{event.preventDefault();void imageAction(new FormData(event.currentTarget));}}><fieldset disabled={!editable||photoBusy}><label>{copy.category}<select name="kind"><option value="logo">{copy.logo}</option><option value="gallery">{copy.gallery}</option></select></label><label>{copy.upload}<input name="file" type="file" accept="image/jpeg,image/png,image/webp" required /></label><button className="button">{copy.upload}</button></fieldset></form>
      </section>
      {photosOnly&&<button className="button secondary" onClick={()=>router.replace(businessEditorReturn(businessId,new URL(window.location.href).searchParams.get('returnTo'),'web'))}>{locale==='el'?'\u03a4\u03ad\u03bb\u03bf\u03c2':'Done'}</button>}{!photosOnly&&<div className="row wrap"><button className="button" disabled={business.status!=='draft'||busy||!ready} onClick={()=>void mutate('request')}>{copy.request}</button>{business.status==='published'&&<button className="button secondary" disabled={busy} onClick={()=>void mutate('unpublish')}>{copy.unpublish}</button>}</div>}
    </>}{message&&<p role="status" aria-live="polite">{copy[message as keyof typeof copy]??copy.network}</p>}
  </main><Footer /></>;
}
