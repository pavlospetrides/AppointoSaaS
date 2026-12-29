import type {ReceiptAppointment} from '@rantelio/domain';
import {bookingConfirmationLines} from '@rantelio/domain';
export function StaticConfirmation({appointment:a,locale}:{appointment:ReceiptAppointment;locale:'en'|'el'}){
 const c=bookingConfirmationLines(a,locale);
 return <article className="confirmation-paper"><strong className="confirmation-wordmark">RANTELIO</strong><h3>{c.business}</h3><p>{c.location}</p><dl>{c.rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p><strong>{c.pay}</strong></p><p>{c.collected}</p><p className="small">{c.notice}</p></article>;
}
