'use client';
import {businessEditorPath} from '@rantelio/domain';
import Link from 'next/link';
import {useEffect} from 'react';
import type {AuthAccess} from '@rantelio/contracts';
import {Header,Footer} from '../components/ui';
import {usePreview} from '../components/preview-context';
import {operationCopy} from '../operations/copy';
import {onboardingCopy} from './onboarding-copy';
import {businessCopy} from './copy';
export function BusinessHub({access,summaries,saved=false}:{access:AuthAccess;saved?:boolean;summaries:Record<string,{status:'draft'|'pending'|'published'|'suspended';step:number}>}){
 const {locale}=usePreview(),c=onboardingCopy[locale],o=operationCopy[locale];
 useEffect(()=>{try{localStorage.setItem(`rantelio.mode:${access.profile.id}`,'business');}catch{/* Mode is a UX preference, never authorization. */}},[access.profile.id]);
 return <><Header/><main id="main" className="page-container"><h1>{c.hub}</h1>{saved&&<p role="status">{c.saved}</p>}<Link className="button" href="/onboarding?new=1">{c.start}</Link>
 {access.memberships.map(m=><section className="workspace-panel" key={m.businessId}><h2>{m.businessName}</h2><p>{m.role}</p>{summaries[m.businessId]&&<p>{businessCopy[locale][summaries[m.businessId]!.status]} · {summaries[m.businessId]!.status==='draft'?`${c.step} ${summaries[m.businessId]!.step} ${c.of} 7`:''}</p>}<div className="business-hub-grid">
 <Link className="button secondary" href={`/dashboard/${m.businessId}/calendar`}>{c.calendar}</Link>
 {m.role==='owner'&&summaries[m.businessId]?.status==='draft'&&<Link className="button" href={`/onboarding?businessId=${m.businessId}`}>{c.resume}</Link>}
 {(['services','staff','schedules','exceptions','settings'] as const).map(section=><Link className="button secondary" key={section} href={`${businessEditorPath(m.businessId,section,'web')}?returnTo=%2Fbusiness-hub`}>{o[section]}</Link>)}
 {m.role==='owner'&&<Link className="button secondary" href={`/dashboard/${m.businessId}/staff`}>{locale==='el'?'Υπηρεσίες επαγγελματιών':'Manage professional services'}</Link>}
 {m.role==='owner'&&<Link className="button secondary" href={`/business-card/${m.businessId}`}>My Rantelio Card</Link>}
 {m.role==='owner'&&<Link className="button secondary" href={`/dashboard/${m.businessId}/profile?returnTo=%2Fbusiness-hub`}>{c.steps[0]}</Link>}
 {m.role==='owner'&&<Link className="button secondary" href={`/dashboard/${m.businessId}/photos?returnTo=%2Fbusiness-hub`}>{locale==='el'?'\u03a6\u03c9\u03c4\u03bf\u03b3\u03c1\u03b1\u03c6\u03af\u03b5\u03c2':'Business photos'}</Link>}
 </div></section>)}<p><Link className="button secondary" href="/" onClick={()=>{try{localStorage.setItem(`rantelio.mode:${access.profile.id}`,'customer');}catch{/* Navigation remains available when preference storage is blocked. */}}}>{c.customer}</Link></p>
 </main><Footer/></>;
}
