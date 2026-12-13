import {useState} from 'react';
import {useRouter} from 'expo-router';
import {providers,sampleDates,sampleTimes,createDraft,canReview} from '@rantelio/preview';
import {calendarCopy} from '@rantelio/i18n';
import {usePreview} from '../lib/preview-context';
import {BookingTimeView} from '../components/booking-time-view';
import {monthGrid} from './booking-calendar-model';
import type {DayStates} from './booking-calendar-model';
import {Label} from '../components/ui';

/** Fixed December2026 fixtures, isolated from the live booking engine. */
export function SyntheticBookingCalendar({id}:{id:string}){
 const {draft:stored,setDraft,locale,t}=usePreview();const router=useRouter();const [month,setMonth]=useState('2026-12-01');
 const provider=providers.find(p=>p.id===id);const draft=stored.providerId===id?stored:createDraft(id);const service=provider?.services.find(s=>s.id===draft.serviceId);
 if(!provider||!service)return <Label>{calendarCopy[locale].selectService}</Label>;
 const date=draft.date||sampleDates[0];const states:DayStates={};
 for(const day of monthGrid(month)){if(!day)continue;const n=Number(day.slice(-2));states[day]=sampleDates.some(d=>d===day)?'available':n%7===6?'fully_booked':n%7===0?'closed':'unavailable';}
 const times=states[date]==='available'?['09:00',...sampleTimes,'17:00']:[];
 return <BookingTimeView synthetic business={provider.name} service={service.name[locale]} staff={draft.staffId==='any'?t.bookingAnyStaff:provider.staff.find(p=>p.id===draft.staffId)?.name??t.bookingAnyStaff} price={service.priceCents} duration={service.minutes} month={month} date={date} min="2026-12-02" max="2026-12-31" today="2026-12-02" days={states} monthLoading={false} monthError={false} slotLoading={false} limited={false} choices={times.map(time=>({key:time,label:time,selected:draft.time===time,disabled:!sampleTimes.some(t=>t===time),onPress:()=>setDraft({...draft,date,time})}))} selectedTime={draft.time} canContinue={canReview(draft)} onDate={date=>setDraft({...draft,date,time:''})} onMonth={value=>{setMonth(value);setDraft({...draft,time:''});}} onBack={()=>router.canGoBack()?router.back():router.replace(`/booking/${id}/staff?preview=synthetic`)} onEdit={()=>router.push(`/booking/${id}/service?preview=synthetic`)} retry={()=>setDraft({...draft,time:''})} onContinue={()=>router.push(`/booking/${id}/review?preview=synthetic`)}/>;
}
