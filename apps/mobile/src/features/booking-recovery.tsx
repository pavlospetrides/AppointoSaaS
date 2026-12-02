import {useState} from 'react';
import type {BookingConfirmation,CustomerAppointment} from '@rantelio/contracts';
import type {PendingBookingRecovery} from '@rantelio/api-client/customer-react';
import {formatCyprusInstant} from '@rantelio/api-client';
import {usePreview} from '../lib/preview-context';
import {useAuth} from '../lib/auth-context';
import {Action,Label,Notice,Panel} from '../components/ui';
function Outcome({appointment:a}:{appointment:CustomerAppointment}){
 const {t,locale}=usePreview();const status={confirmed:t.bookingConfirmed,cancelled:t.bookingCancelled,completed:t.bookingCompleted,no_show:t.bookingNoShow}[a.status];
 return <Panel><Label>{a.businessName} · {a.serviceName}</Label><Label>{formatCyprusInstant(a.startsAt,locale)} · {status}</Label><Label>{t.bookingReference}: {a.reference}</Label><Action title={t.bookingDetails} href={`/appointment/${a.id}`} secondary/></Panel>;
}
export function BookingRecoveryPanel({recovery:r,onCommitted,onCleared}:{recovery:PendingBookingRecovery;onCommitted:(result:BookingConfirmation)=>void;onCleared:()=>void}){
 const {t}=usePreview();const auth=useAuth();const [stop,setStop]=useState(false);const result=r.reconciliation;
 if(!r.ready)return <Label>{t.authWorking}</Label>;
 const message=r.issue==='corrupt'?t.recoveryCorrupt:r.issue==='conflict'?t.recoveryConflict:r.issue==='unavailable'?t.recoveryUnavailable:r.issue==='rejected'?t.recoveryRejected:t.recoveryUncertain;
 const status=result?{unknown:t.recoveryCorrupt,unresolved:t.recoveryUnresolved,recorded:t.recoveryRecorded,recorded_private:t.recoveryRestricted,retired:t.recoveryRetired,settled:t.recoverySettled,changed:t.recoveryChanged}[result.state]:null;
 return <Panel><Label kind="title">{t.recoveryTitle}</Label><Notice>{message}</Notice>
  {r.pending&&r.issue==='uncertain'&&!r.canClear&&<Action title={t.bookingRecover} disabled={r.busy} onPress={async()=>{const confirmation=await r.run();if(confirmation)onCommitted(confirmation);else await auth.refresh();}}/>}
  <Action title={t.recoveryInspect} disabled={r.busy} secondary onPress={async()=>{setStop(false);if(!await r.inspect())await auth.refresh();}}/>
  {status&&<Notice>{status}</Notice>}{result?.appointment&&<Outcome appointment={result.appointment}/>}
  {result?.recent&&<><Label kind="title">{t.recoveryRecent}</Label>{result.recent.appointments.map(a=><Outcome key={a.id} appointment={a}/>)}</>}
  {result&&!r.canClear&&<><Notice>{t.recoveryStopWarning}</Notice>{stop?<><Action title={t.recoveryStopConfirm} disabled={r.busy} onPress={async()=>{setStop(false);if(!await r.inspect('settle'))await auth.refresh();}}/><Action title={t.back} secondary onPress={()=>setStop(false)}/></>:<Action title={t.recoveryStop} disabled={r.busy} secondary onPress={()=>setStop(true)}/>}</>}
  {r.canClear&&<><Notice>{t.recoveryClearNote}</Notice><Action title={t.recoveryClear} disabled={r.busy} onPress={async()=>{if(await r.acknowledge())onCleared();else await auth.refresh();}}/></>}
  <Action title={t.bookingAppointments} href="/appointments" secondary/>
 </Panel>;
}
