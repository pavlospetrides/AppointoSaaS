import {useState} from 'react';
import {ActivityIndicator,Linking,Pressable,View} from 'react-native';
import type {ReactNode} from 'react';
import type {AvailabilityOffer} from '@rantelio/contracts';
import {formatCyprusInstant} from '@rantelio/api-client';
import {marketplaceCopy,profileCopy} from '@rantelio/i18n';
import {profileTokens as p,tokens} from '@rantelio/design-tokens';
import {Label} from '../components/ui';
import {usePreview} from '../lib/preview-context';
import type {ProfileModel,ProfileDetails} from './profile-data';

export function ProfileAbout({business,details,offer,loading,error,retry}:{business:ProfileModel;details:ProfileDetails;offer?:AvailabilityOffer|null;loading:boolean;error:boolean;retry:()=>void}){
  const {locale,colors,t}=usePreview();const c=profileCopy[locale];const m=marketplaceCopy[locale];
  const [contactError,setContactError]=useState(false);
  const section=(title:string,children:ReactNode)=><View style={{gap:p.gap}}><Label accessibilityRole="header" style={{fontSize:p.titleSize,fontWeight:'600'}}>{title}</Label>{children}</View>;
  const button=(title:string,onPress:()=>void)=><Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>({minHeight:tokens.touch,paddingVertical:p.gap,paddingHorizontal:p.inset,justifyContent:'center',backgroundColor:colors.soft,borderRadius:p.smallRadius,borderCurve:'continuous',opacity:pressed?.7:1})}><Label style={{fontWeight:'600',color:colors.accent}}>{title}</Label></Pressable>;
  const open=(url:string)=>{setContactError(false);void Linking.openURL(url).catch(()=>setContactError(true));};
  return <View style={{gap:p.section}}>
    {section(c.about,<>{business.synthetic&&<Label kind="small" style={{color:colors.accent}}>{c.demo}</Label>}{!!business.description&&<Label selectable>{business.description}</Label>}</>)}
    {!business.synthetic&&<>
      {business.location&&section(c.address,<Label selectable>{[business.location.address,business.location.city,business.location.district].filter(Boolean).join(', ')}</Label>)}
      {loading&&<View accessibilityLiveRegion="polite" style={{flexDirection:'row',gap:p.gap,alignItems:'center'}}><ActivityIndicator color={colors.accent}/><Label kind="muted">{t.loading}</Label></View>}
      {error&&<View style={{gap:p.gap}}><Label selectable accessibilityRole="alert" style={{color:colors.danger}}>{t.catalogueError}</Label>{button(t.retry,retry)}</View>}
      {details&&<>
        {details.branches.length>0&&section(m.branches,<View style={{gap:p.inset}}>{details.branches.map(b=><View key={b.id} style={{gap:p.gap}}>
          <Label selectable style={{fontWeight:'600'}}>{[b.address,b.city,b.district].filter(Boolean).join(', ')}</Label>
          <Label kind="small" style={{color:colors.muted}}>{c.hours}</Label>
          {b.hours.length?b.hours.map((h,i)=><View key={`${h.weekday}:${i}`} style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:p.gap}}><Label selectable>{m.day[h.weekday]}</Label><Label selectable style={{fontVariant:['tabular-nums']}}>{h.opens.slice(0,5)}–{h.closes.slice(0,5)}</Label></View>):<Label kind="muted">{m.closed}</Label>}
        </View>)}</View>)}
        {section(c.policies,<View style={{gap:p.gap}}><Label selectable>{t.bookingCutoff.replace('{hours}',String(details.policy.cancellationCutoffMinutes/60))}</Label><Label selectable kind="muted">{t.bookingLead}: {details.policy.leadMinutes}</Label><Label selectable kind="muted">{t.bookingHorizon}: {details.policy.horizonDays}</Label></View>)}
      </>}
      {!!(business.publicContact.phone||business.publicContact.email||business.publicContact.website)&&section(c.contact,<View style={{gap:p.gap}}>
        {!!business.publicContact.phone&&button(`${c.call} · ${business.publicContact.phone}`,()=>open(`tel:${business.publicContact.phone}`))}
        {!!business.publicContact.email&&button(`${c.email} · ${business.publicContact.email}`,()=>open(`mailto:${business.publicContact.email}`))}
        {!!business.publicContact.website&&button(c.website,()=>open(business.publicContact.website))}
        {contactError&&<Label selectable accessibilityRole="alert" style={{color:colors.danger}}>{t.catalogueError}</Label>}
      </View>)}
      {offer&&section(c.nextAvailable,<View style={{gap:p.gap}}><Label selectable style={{fontWeight:'600'}}>{offer.serviceName}</Label><Label selectable>{formatCyprusInstant(offer.startsAt,locale)}</Label><Label selectable kind="muted">{offer.staffPublicName}</Label></View>)}
    </>}
  </View>;
}
