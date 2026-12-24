'use client';
import Link from 'next/link';
import {useEffect} from 'react';
import type {AuthAccess} from '@rantelio/contracts';
import {Header,Footer} from '../components/ui';
import {usePreview} from '../components/preview-context';
import {operationCopy} from '../operations/copy';
import {onboardingCopy} from './onboarding-copy';
import {businessCopy} from './copy';
export function BusinessHub({access,summaries}:{access:AuthAccess;summaries:Record<string,{status:'draft'|'pending'|'published'|'suspended';step:number}>}){
 const {locale}=usePreview(),c=onboardingCopy[locale],o=operationCopy[locale];
 useEffect(()=>{try{localStorage.setItem(`rantelio.mode:${access.profile.id}`,'business');}catch{/* Mode is a UX preference, never authorization. */}},[access.profile.id]);
 return <><Header/><main id="main" className="page-container"><h1>{c.hub}</h1><Link className="button" href="/onboarding?new=1">{c.start}</Link>
 {access.memberships.map(m=><section className="workspace-panel" key={m.businessId}><h2>{m.businessName}</h2><p>{m.role}</p>{summaries[m.businessId]&&<p>{businessCopy[locale][summaries[m.businessId]!.status]} · {c.step} {summaries[m.businessId]!.step} {c.of} 7</p>}<div className="business-hub-grid">
 <Link className="button secondary" href={`/dashboard/${m.businessId}/calendar`}>{c.calendar}</Link>
 {m.role==='owner'&&<Link className="button" href={`/onboarding?businessId=${m.businessId}`}>{c.resume}</Link>}
 {(['services','staff','schedules','exceptions','settings'] as const).map(section=><Link className="button secondary" key={section} href={m.role==='owner'?`/onboarding?businessId=${m.businessId}&step=${({services:3,staff:4,schedules:5,exceptions:5,settings:6})[section]}`:`/dashboard/${m.businessId}/${section}`}>{o[section]}</Link>)}
 {m.role==='owner'&&<Link className="button secondary" href={`/dashboard/${m.businessId}/staff`}>{locale==='el'?'Υπηρεσίες επαγγελματιών':'Manage professional services'}</Link>}
 {m.role==='owner'&&<Link className="button secondary" href={`/business-card/${m.businessId}`}>My Rantelio Card</Link>}
 {m.role==='owner'&&<Link className="button secondary" href={`/dashboard/${m.businessId}/profile`}>{c.steps[0]}</Link>}
 </div></section>)}<p><Link className="button secondary" href="/" onClick={()=>{try{localStorage.setItem(`rantelio.mode:${access.profile.id}`,'customer');}catch{/* Navigation remains available when preference storage is blocked. */}}}>{c.customer}</Link></p>
 </main><Footer/></>;
}
