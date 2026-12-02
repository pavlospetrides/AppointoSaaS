'use client';
import {useState} from 'react';
import Link from 'next/link';
import type {BookingConfirmation,CustomerAppointment} from '@rantelio/contracts';
import type {PendingBookingRecovery} from '@rantelio/api-client/customer-react';
import {formatCyprusInstant} from '@rantelio/api-client';
import {usePreview} from '../components/preview-context';
import {useAuth} from '../auth/client';
function Outcome({appointment:a}:{appointment:CustomerAppointment}){
 const {t,locale}=usePreview();const status={confirmed:t.bookingConfirmed,cancelled:t.bookingCancelled,completed:t.bookingCompleted,no_show:t.bookingNoShow}[a.status];
 return <article><p>{a.businessName} · {a.serviceName}</p><p>{formatCyprusInstant(a.startsAt,locale)} · {status}</p><p>{t.bookingReference}: {a.reference}</p><Link href={`/appointment/${a.id}`}>{t.bookingDetails}</Link></article>;
}
export function BookingRecoveryPanel({recovery:r,onCommitted,onCleared}:{recovery:PendingBookingRecovery;onCommitted:(result:BookingConfirmation)=>void;onCleared:()=>void}){
 const {t}=usePreview();const auth=useAuth();const [stop,setStop]=useState(false);const result=r.reconciliation;
 if(!r.ready)return <p role="status">{t.authWorking}</p>;
 const message=r.issue==='corrupt'?t.recoveryCorrupt:r.issue==='conflict'?t.recoveryConflict:r.issue==='unavailable'?t.recoveryUnavailable:r.issue==='rejected'?t.recoveryRejected:t.recoveryUncertain;
 const status=result?{unknown:t.recoveryCorrupt,unresolved:t.recoveryUnresolved,recorded:t.recoveryRecorded,recorded_private:t.recoveryRestricted,retired:t.recoveryRetired,settled:t.recoverySettled,changed:t.recoveryChanged}[result.state]:null;
 return <section aria-label={t.recoveryTitle}><h3>{t.recoveryTitle}</h3><p role="status">{message}</p>
  {r.pending&&r.issue==='uncertain'&&!r.canClear&&<button className="button" disabled={r.busy} onClick={async()=>{const confirmation=await r.run();if(confirmation)onCommitted(confirmation);else await auth.refresh();}}>{t.bookingRecover}</button>}
  <button className="button secondary" disabled={r.busy} onClick={async()=>{setStop(false);if(!await r.inspect())await auth.refresh();}}>{t.recoveryInspect}</button>
  {status&&<p role="status">{status}</p>}{result?.appointment&&<Outcome appointment={result.appointment}/>}
  {result?.recent&&<><h4>{t.recoveryRecent}</h4>{result.recent.appointments.map(a=><Outcome key={a.id} appointment={a}/>)}</>}
  {result&&!r.canClear&&<><p>{t.recoveryStopWarning}</p>{stop?<><button className="button" disabled={r.busy} onClick={async()=>{setStop(false);if(!await r.inspect('settle'))await auth.refresh();}}>{t.recoveryStopConfirm}</button><button className="button secondary" onClick={()=>setStop(false)}>{t.back}</button></>:<button className="button secondary" disabled={r.busy} onClick={()=>setStop(true)}>{t.recoveryStop}</button>}</>}
  {r.canClear&&<><p>{t.recoveryClearNote}</p><button className="button" disabled={r.busy} onClick={async()=>{if(await r.acknowledge())onCleared();else await auth.refresh();}}>{t.recoveryClear}</button></>}
  <Link href="/appointments">{t.bookingAppointments}</Link>
 </section>;
}
