'use client';
import { useEffect,useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { publicBusinessSchema,publicCategorySchema } from '@rantelio/contracts';
import type { PublicBusiness } from '@rantelio/contracts';
import { Header,Footer } from '../components/ui';
import { usePreview } from '../components/preview-context';
import { businessCopy } from './copy';
type Category={id:string;slug:string;name:{en:string;el:string}};
export function BusinessDirectory(){
  const {locale}=usePreview();const copy=businessCopy[locale];
  const [search,setSearch]=useState('');const [city,setCity]=useState('');const [category,setCategory]=useState('');const [offset,setOffset]=useState(0);const [retry,setRetry]=useState(0);
  const [state,setState]=useState<'loading'|'ready'|'error'>('loading');const [businesses,setBusinesses]=useState<PublicBusiness[]>([]);const [categories,setCategories]=useState<Category[]>([]);
  useEffect(()=>{
    const controller=new AbortController();let current=true;
    const timer=setTimeout(()=>{if(!current)return;setState('loading');const params=new URLSearchParams({search,city,category,offset:String(offset)});
      void fetch(`/api/catalogue?${params}`,{cache:'no-store',signal:controller.signal}).then(async response=>{if(!response.ok)throw new Error('TEMPORARY_FAILURE');const data=await response.json();const rows=publicBusinessSchema.array().parse(data.businesses);const groups=publicCategorySchema.array().parse(data.categories);if(current){setBusinesses(rows);setCategories(groups);setState('ready');}}).catch(()=>{if(current&&!controller.signal.aborted){setBusinesses([]);setState('error');}});
    },180);
    return()=>{current=false;clearTimeout(timer);controller.abort();};
  },[search,city,category,offset,retry]);
  return <><Header /><main id="main" className="page-container"><div className="page-heading"><div><h1>{copy.directory}</h1><p>{copy.directoryIntro}</p></div><Link href="/explore?preview=synthetic">{copy.preview}</Link></div>
    <div className="search-form"><label>{copy.search}<input type="search" value={search} maxLength={100} onChange={event=>{setSearch(event.target.value);setOffset(0);}} /></label><label>{copy.city}<input value={city} placeholder={copy.allCities} maxLength={100} onChange={event=>{setCity(event.target.value);setOffset(0);}} /></label><label>{copy.category}<select value={category} onChange={event=>{setCategory(event.target.value);setOffset(0);}}><option value="">{copy.allCategories}</option>{categories.map(item=><option key={item.id} value={item.slug}>{item.name[locale]}</option>)}</select></label></div>
    {state==='loading'?<section className="state-panel" role="status" aria-busy="true">{copy.loading}</section>:state==='error'?<section className="state-panel" role="alert"><p>{copy.network}</p><button className="button" onClick={()=>setRetry(value=>value+1)}>{copy.retry}</button></section>:!businesses.length?<section className="state-panel" role="status">{copy.empty}</section>:<div className="provider-grid">{businesses.map(business=>{
      const image=business.media.find(item=>item.kind==='cover')??business.media.find(item=>item.kind==='logo');
      return <article className="provider-card" key={business.id}>{image&&<Link className="provider-image" href={`/book/${business.slug}`} tabIndex={-1} aria-hidden="true"><Image unoptimized src={`/api/business-media/${image.id}`} alt="" width={650} height={480} /></Link>}<div className="provider-card-body"><span className="muted">{business.categoryName[locale]}</span><h2><Link href={`/book/${business.slug}`}>{business.name}</Link></h2><p>{business.location?.city}</p><p className="small muted">{copy.bookingUnavailable}</p></div></article>;
    })}</div>}
    <div className="row wrap">{offset>0&&<button className="button secondary" onClick={()=>setOffset(value=>Math.max(0,value-24))}>{locale==='el'?'Προηγούμενα':'Previous'}</button>}{state==='ready'&&businesses.length===24&&<button className="button secondary" disabled={offset>=9984} onClick={()=>setOffset(value=>value+24)}>{copy.more}</button>}</div>
  </main><Footer /></>;
}
