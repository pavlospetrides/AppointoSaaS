'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { providers } from '@rantelio/preview';
import { usePreview } from '../components/preview-context';
import { DemoNotice, Footer, Header, Icon, ProviderCard } from '../components/ui';

export function Landing() {
  const { t, locale } = usePreview();
  const [selected, setSelected] = useState(0);
  const provider = providers[selected]!;
  return <><Header /><DemoNotice /><main id="main"><div className="landing-split"><div className="landing-reading"><section className="hero-copy"><h1>{t.hero}</h1><p className="hero-body">{t.heroBody}</p><Link className="button" href="/explore">{t.exploreAction}<Icon name="arrow" size={19} /></Link><div className="hero-categories" aria-label={t.categories}>{providers.map((item,index) => <button className={selected === index ? 'category-link active' : 'category-link'} key={item.id} onClick={() => setSelected(index)} aria-pressed={selected === index}><Icon name={item.category} size={21} />{t[item.category]}</button>)}</div></section><section className="landing-discovery" data-ui><h2>{t.discover}</h2><p>{t.discoverBody}</p><ProviderCard provider={provider} compact /></section><section className="how-section"><h2>{t.howTitle}</h2>{(['One','Two','Three'] as const).map((item,index) => <div className="how-item" key={item}><p><strong>{t[`how${item}`]}</strong> {t[`how${item}Body`]}</p><Image src={`/images/${providers[index + 1]!.image}.jpg`} alt={t.illustrative} width={600} height={280} sizes="(max-width: 800px) 90vw, 40vw" /></div>)}</section><section className="business-invitation"><Icon name="calendar" size={32} /><h2>{t.businessTitle}</h2><p>{t.businessBody}</p><Link className="button secondary" href="/dashboard/demo">{t.businessAction}</Link></section></div><figure className="landing-photo"><div className="landing-photo-frame"><Image key={provider.id} src={`/images/${provider.image}.jpg`} alt={`${t.illustrative}: ${t[provider.category]}`} fill priority sizes="(max-width: 800px) 100vw, 50vw" /></div><figcaption><span>{t[provider.category]}</span><span>{provider.area[locale]}</span></figcaption></figure></div></main><Footer /></>;
}
