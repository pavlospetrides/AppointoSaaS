import type {ReceiptAppointment} from '@rantelio/domain';
import {bookingConfirmationLines} from '@rantelio/domain';
import {Label,Panel} from '../components/ui';
export function NativeStaticConfirmation({appointment:a,locale}:{appointment:ReceiptAppointment;locale:'en'|'el'}){
 const c=bookingConfirmationLines(a,locale);
 return <Panel><Label style={{letterSpacing:3,textAlign:'center',fontWeight:'700'}}>RANTELIO</Label><Label kind="title">{c.business}</Label><Label>{c.location}</Label>{c.rows.map(([label,value])=><Panel key={label} style={{padding:8,borderWidth:0}}><Label kind="small">{label}</Label><Label selectable>{value}</Label></Panel>)}<Label style={{fontWeight:'700'}}>{c.pay}</Label><Label>{c.collected}</Label><Label kind="small">{c.notice}</Label></Panel>;
}
