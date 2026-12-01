'use client';
import { useRouter } from 'next/navigation';
import { Header,Footer } from '../components/ui';
import { usePreview } from '../components/preview-context';
import { businessCopy } from './copy';
export function BusinessUnavailable(){const {locale}=usePreview();const router=useRouter();const copy=businessCopy[locale];return <><Header /><main id="main" className="page-container"><section className="state-panel" role="alert"><h1>{copy.profile}</h1><p>{copy.network}</p><button className="button" onClick={()=>router.refresh()}>{copy.retry}</button></section></main><Footer /></>;}
