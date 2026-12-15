import {outsideIntervals,scheduleSignature} from './features/schedule-validation';
const normal=[{weekday:1,start:'09:00',end:'17:00'}];
it.each([
 ['09:00','17:00',0],['10:00','16:00',0],['08:00','17:00',1],['09:00','19:00',1],
] as const)('identifies owner approval for %s–%s relative to normal openings', (start,end,count)=>{
 expect(outsideIntervals([{weekday:1,start,end}],normal)).toHaveLength(count);
});
it('treats a closed day and a business break as requiring separate professional approval',()=>{
 expect(outsideIntervals([{weekday:0,start:'10:00',end:'12:00'}],normal)).toHaveLength(1);
 expect(outsideIntervals([{weekday:1,start:'09:00',end:'17:00'}],[{weekday:1,start:'09:00',end:'12:00'},{weekday:1,start:'13:00',end:'17:00'}])).toHaveLength(1);
});
it('compares overnight authorizations and persisted split rows canonically across Sunday',()=>{
 expect(scheduleSignature([{weekday:0,start:'22:00',end:'02:00'}])).toBe(scheduleSignature([{weekday:0,start:'22:00',end:'24:00'},{weekday:1,start:'00:00',end:'02:00'}]));
 expect(outsideIntervals([{weekday:1,start:'00:00',end:'01:00'}],[{weekday:0,start:'22:00',end:'02:00'}])).toHaveLength(0);
});
