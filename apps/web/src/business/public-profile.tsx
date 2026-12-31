'use client';
import {ProfessionalAvatar} from './professional-avatar';
import {FavoriteButton,PublicReviews} from '../account/customer-account';
import Image from 'next/image';
import {PublicProfileDetails} from './profile-details';
import Link from 'next/link';
import type {ReactNode} from 'react';
import type { OwnerBusiness,PublicBusiness } from '@rantelio/contracts';
import { Header,Footer } from '../components/ui';
import { usePreview } from '../components/preview-context';
import { businessCopy } from './copy';

export function BusinessProfile({business,privatePreview=false,booking}:{business:PublicBusiness|OwnerBusiness;privatePreview?:boolean;booking?:ReactNode}){
  const {locale,t}=usePreview();const copy=businessCopy[locale];
  const cover=business.media.find(m=>m.kind==='cover');const logo=business.media.find(m=>m.kind==='logo');
  return <><Header /><main id="main" className="page-container business-public-profile">
    {privatePreview&&<aside className="demo-notice"><strong>{copy.privatePreview}</strong><Link href={`/dashboard/${business.id}/profile`}>{copy.back}</Link></aside>}
    {cover&&<Image className="profile-photo" unoptimized src={`/api/business-media/${cover.id}`} alt={copy.cover} width={1200} height={500} />}
    <div className="provider-heading">{logo&&<Image className="business-logo" unoptimized src={`/api/business-media/${logo.id}`} alt={copy.logo} width={100} height={100} />}<div><p className="muted">{business.categoryName[locale]}</p><h1>{business.name}</h1><p>{copy[business.status]} · {business.verificationState==='verified' ? (locale==='el'?'Επαληθευμένο':'Verified'):copy.unverified}</p></div></div>
    {business.slug.startsWith('fictional-')&&<p className="status-tag">{copy.synthetic}</p>}
    {booking?<><a className="button" href="#booking">{t.bookNow}</a><section id="booking" className="workspace-panel">{booking}</section></>:<button className="button" disabled>{copy.bookingUnavailable}</button>}
    {!privatePreview&&<><FavoriteButton businessId={business.id} returnTo={`/book/${business.slug}`}/><PublicReviews businessId={business.id}/></>}{!privatePreview&&<PublicProfileDetails slug={business.slug} businessId={business.id}/>}
    <section className="workspace-panel"><h2>{t.about}</h2><p className="business-description">{business.description}</p></section>
    {business.services.length>0&&<section className="workspace-panel"><h2>{t.services}</h2><ul>{business.services.map(service=><li key={service.id}><h3>{service.name}</h3><p className="business-description">{service.description}</p><p>{new Intl.NumberFormat(locale==='el'?'el-CY':'en-CY',{style:'currency',currency:'EUR'}).format(service.priceCents/100)} · {service.durationMinutes} {locale==='el'?'λεπτά':'minutes'}</p></li>)}</ul></section>}
    {business.staff.length>0&&<section className="workspace-panel"><h2>{t.staff}</h2><ul>{business.staff.map(person=><li key={person.id}><ProfessionalAvatar business={business} staffId={person.id} name={person.name} authenticated={privatePreview}/>{person.name}</li>)}</ul></section>}
    {business.location&&<section className="workspace-panel"><h2>{t.location}</h2><p>{business.location.address}</p><p>{business.location.city}, {business.location.district}</p><p className="muted">{copy.timezone}: {business.location.timezone}</p></section>}
    <section className="workspace-panel"><h2>{copy.contact}</h2>{business.publicContact.phone&&<p>{copy.phone}: {business.publicContact.phone}</p>}{business.publicContact.email&&<p>{copy.email}: {business.publicContact.email}</p>}{business.publicContact.website&&<p><a href={business.publicContact.website} rel="noopener noreferrer">{business.publicContact.website}</a></p>}</section>
    {business.media.some(m=>m.kind==='gallery')&&<section className="workspace-panel"><h2>{copy.gallery}</h2><div className="business-gallery">{business.media.filter(m=>m.kind==='gallery').map(media=><Image unoptimized key={media.id} src={`/api/business-media/${media.id}`} alt={copy.gallery} width={500} height={350} />)}</div></section>}
  </main><Footer /></>;
}
