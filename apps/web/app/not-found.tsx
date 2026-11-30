'use client';
import Link from 'next/link';
import { usePreview } from '../src/components/preview-context';
import { Header, DemoNotice } from '../src/components/ui';
export default function NotFound() { const { t } = usePreview(); return <><Header /><DemoNotice /><main id="main" className="page-container"><section className="state-panel"><h1>{t.notFound}</h1><p>{t.notFoundBody}</p><Link href="/explore" className="button">{t.exploreAction}</Link></section></main></>; }
