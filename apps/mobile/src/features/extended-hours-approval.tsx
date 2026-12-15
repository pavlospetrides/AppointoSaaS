import type {WeeklyInterval} from '@rantelio/contracts';
import {Action,Label,Notice,Panel} from '../components/ui';
import type {OnboardingCopy} from './business-onboarding-copy';
export function ExtendedHoursApproval({name,extended,opening,approved,busy,c,locale,approve}:{name:string;extended:WeeklyInterval[];opening:WeeklyInterval[];approved?:'bookable'|'schedule-only'|'revoke';busy:boolean;c:OnboardingCopy;locale:'en'|'el';approve:(mode:'bookable'|'schedule-only'|'revoke')=>void}){
 const el=locale==='el';
 return <Panel>
  <Label kind="title">{el?'Διευρυμένο ωράριο':'Out-of-hours professional schedule'}: {name}</Label>
  {extended.map((row,index)=><Label key={index}>{c.days[row.weekday]} {row.start}–{row.end} · {el?'Κανονικό ωράριο':'Normal business hours'}: {opening.filter(o=>o.weekday===row.weekday).map(o=>o.start+'–'+o.end).join(', ')||(el?'Κλειστά':'Closed')}</Label>)}
  <Notice>{el?'Η έγκριση ισχύει μόνο για αυτό το ωράριο και επαγγελματία. Οι αργίες, τα διαλείμματα και οι άδειες συνεχίζουν να ισχύουν.':'Approval applies only to this exact professional schedule. Closures, breaks and leave still apply.'}</Notice>
  {approved&&<Notice>{el?'Απόφαση ιδιοκτήτη':'Owner decision'}: {approved==='bookable'?(el?'Επιτρέπονται πρόσθετες κρατήσεις':'Extended booking allowed'):approved==='schedule-only'?(el?'Μόνο ωράριο, χωρίς πρόσθετες κρατήσεις':'Schedule only, extended booking closed'):(el?'Ανακλήθηκε':'Revoked')}</Notice>}
  <Action title={el?'Έγκριση ωραρίου και κρατήσεων':'Approve extended hours and customer booking'} disabled={busy} onPress={()=>approve('bookable')}/>
  <Action title={el?'Έγκριση ωραρίου χωρίς πρόσθετες κρατήσεις':'Approve schedule only; keep extended booking closed'} secondary disabled={busy} onPress={()=>approve('schedule-only')}/>
  {approved&&approved!=='revoke'&&<Action title={el?'Ανάκληση έγκρισης':'Revoke extended-hours authorization'} secondary disabled={busy} onPress={()=>approve('revoke')}/>}
 </Panel>;
}
