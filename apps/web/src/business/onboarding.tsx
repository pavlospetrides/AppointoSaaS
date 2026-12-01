'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header,Footer } from '../components/ui';
import { usePreview } from '../components/preview-context';
import { authAction,useAuth } from '../auth/client';
import { businessCopy } from './copy';
type Category={id:string;slug:string;name:{en:string;el:string}};
export function BusinessOnboarding({categories}:{categories:Category[]}){
  const {t,locale}=usePreview();const copy=businessCopy[locale];const router=useRouter();const {access,refresh}=useAuth();const [busy,setBusy]=useState(false);const [failed,setFailed]=useState(false);
  return <><Header /><main id="main" className="page-container"><h1>{t.authOnboarding}</h1><p>{t.authDraftExplanation}</p>{access?.memberships.filter(member=>member.role==='owner').map(member=><p key={member.businessId}><Link href={`/dashboard/${member.businessId}/profile`}>{member.businessName} — {copy.profile}</Link></p>)}<form className="settings-form" onSubmit={async event=>{event.preventDefault();setBusy(true);setFailed(false);try{const fields=Object.fromEntries(new FormData(event.currentTarget));const result=await authAction('onboard',fields);await refresh();if(typeof result.data!=='string')throw new Error('Invalid business');router.push(`/dashboard/${result.data}`);}catch{setFailed(true);}finally{setBusy(false);}}}><label>{t.authBusinessName}<input name="name" required minLength={1} maxLength={160} /></label><label>{copy.category}<select name="category" required>{categories.map(category=><option key={category.id} value={category.id}>{category.name[locale]}</option>)}</select></label><button className="button" disabled={busy||!categories.length}>{t.authCreateDraft}</button>{failed&&<p role="alert">{copy.network}</p>}</form></main><Footer /></>;
}
