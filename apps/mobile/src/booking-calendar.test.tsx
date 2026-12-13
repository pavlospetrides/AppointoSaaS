import {boundedCalendarDate,monthGrid,shiftMonth,uniqueTimes,offerTimeLabels,loadOfferDays} from './features/booking-calendar-model';
import {fixtureOffer} from '../../../tests/e2e/customer-booking-fixture';

it('keeps Monday-first positions, leap days and month boundaries',()=>{
 const grid=monthGrid('2028-02-01');expect(grid).toHaveLength(35);expect(grid[0]).toBeNull();expect(grid[1]).toBe('2028-02-01');expect(grid).toContain('2028-02-29');expect(grid).not.toContain('2028-03-01');
 expect(shiftMonth('2026-12-01',1)).toBe('2027-01-01');expect(shiftMonth('2027-01-01',-1)).toBe('2026-12-01');
});
it('sorts actual instants and deduplicates any-professional offers without changing canonical identity',()=>{
 const second={...fixtureOffer,staffId:'60000000-0000-4000-8000-000000000098'};
 expect(uniqueTimes([fixtureOffer,second])).toEqual([fixtureOffer]);
 const later={...fixtureOffer,startsAt:'2026-12-10T11:00:00Z'};expect(uniqueTimes([later,fixtureOffer])[0]).toBe(fixtureOffer);
});
it('completes pagination in valid seven-day windows before classifying zero-offer dates',async()=>{
 const calls:{dateFrom:string;dateTo:string;cursor?:string|null}[]=[];
 const search=jest.fn(async q=>{calls.push(q);return q.cursor?{offers:[{...fixtureOffer,localStart:'2026-12-16T12:00'}],nextCursor:null}:{offers:Array.from({length:50},()=>fixtureOffer),nextCursor:'page2'};});
 const days=await loadOfferDays(search,{businessId:fixtureOffer.businessId,locationId:fixtureOffer.locationId,serviceId:fixtureOffer.serviceId,staffId:null},'2026-12-10','2026-12-20',new AbortController().signal);
 expect(calls.every(q=>Date.parse(q.dateTo)-Date.parse(q.dateFrom)<=6*86400000)).toBe(true);expect(calls).toHaveLength(4);expect(days['2026-12-16']).toBe('available');expect(days['2026-12-15']).toBe('unavailable');
});
it('never returns authoritative empty day states from failed or incomplete pagination',async()=>{
 const search=jest.fn().mockResolvedValueOnce({offers:[fixtureOffer],nextCursor:'more'}).mockRejectedValueOnce(new Error('RATE_LIMITED'));
 await expect(loadOfferDays(search,{businessId:fixtureOffer.businessId,locationId:fixtureOffer.locationId,serviceId:fixtureOffer.serviceId,staffId:null},'2026-12-10','2026-12-16',new AbortController().signal)).rejects.toThrow();
});
it('recovers malformed, nonexistent and out-of-horizon route dates without trapping month navigation',()=>{
 for(const value of ['garbage','2026-02-30','2020-01-01'])expect(boundedCalendarDate(value,'2026-12-02','2027-01-31')).toBe('2026-12-02');
 expect(boundedCalendarDate('2030-01-01','2026-12-02','2027-01-31')).toBe('2027-01-31');
 expect(boundedCalendarDate('2026-12-15','2026-12-02','2027-01-31')).toBe('2026-12-15');
});
it('distinguishes repeated Cyprus clock times during autumn DST without losing exact instants',()=>{
 const offers=uniqueTimes([{...fixtureOffer,startsAt:'2026-10-25T00:30:00Z'},{...fixtureOffer,startsAt:'2026-10-25T01:30:00Z'}]);
 expect(offers).toHaveLength(2);const labels=offerTimeLabels(offers,'en');expect([...labels.values()]).toEqual(['03:30 GMT+3','03:30 GMT+2']);
});
it('stops cancelled and repeated-cursor scans without declaring unknown dates unavailable',async()=>{
 const scope={businessId:fixtureOffer.businessId,locationId:fixtureOffer.locationId,serviceId:fixtureOffer.serviceId,staffId:null};const abort=new AbortController();abort.abort();const search=jest.fn();
 await expect(loadOfferDays(search,scope,'2026-12-10','2026-12-16',abort.signal)).rejects.toThrow('ABORTED');expect(search).not.toHaveBeenCalled();
 await expect(loadOfferDays(async()=>({offers:[],nextCursor:'same'}),scope,'2026-12-10','2026-12-16',new AbortController().signal)).rejects.toThrow('INCOMPLETE_AVAILABILITY');
});
