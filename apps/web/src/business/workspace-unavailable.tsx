'use client';
import Link from 'next/link';
import { Header,Footer } from '../components/ui';
import { usePreview } from '../components/preview-context';
import { businessCopy } from './copy';
export function UnavailableWorkspace({businessId,canEdit=true}:{businessId:string;canEdit?:boolean}){const {locale,t}=usePreview();const copy=businessCopy[locale];return <><Header /><main id="main" className="page-container"><h1>{t.workspace}</h1><p>{copy.unavailable}</p><Link className="button" href={canEdit?`/dashboard/${businessId}/profile`:'/account'}>{canEdit?copy.profile:t.authAccount}</Link></main><Footer /></>;}
