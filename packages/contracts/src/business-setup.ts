import {z} from 'zod';
import {weeklyIntervalSchema} from './operations.ts';
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const defaultCardStyle={background:'#f5f1e8',text:'#171b26',pattern:'#3645d8',strap:'#20273b'};
export const cardPalettes=[defaultCardStyle,{background:'#20273b',text:'#ffffff',pattern:'#a9b5ff',strap:'#3645d8'},{background:'#fff4df',text:'#36251b',pattern:'#b46a36',strap:'#50362b'}];
export function colorLuminance(color:string){const c=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);return c[0]!*0.2126+c[1]!*0.7152+c[2]!*0.0722;}
export const cardStyleSchema=z.object({background:color,text:color,pattern:color,strap:color}).strict().refine(value=>{const a=colorLuminance(value.background),b=colorLuminance(value.text);return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)>=4.5;},{message:'CARD_TEXT_CONTRAST'});
export type CardStyle=z.infer<typeof cardStyleSchema>;
export const businessSetupPreferencesSchema=z.object({teamMode:z.enum(['solo','team']).nullable(),cardStyle:cardStyleSchema}).strict();
export type BusinessSetupPreferences=z.infer<typeof businessSetupPreferencesSchema>;
export const scheduleTargetSchema=z.object({locationId:z.uuid(),staffId:z.uuid().nullable(),intervals:weeklyIntervalSchema.array().max(98),extendedHours:z.enum(['bookable','schedule-only','revoke']).optional()}).strict().refine(t=>!t.extendedHours||t.staffId!==null);
export const scheduleBatchSchema=scheduleTargetSchema.array().min(1).max(100).refine(rows=>new Set(rows.map(r=>`${r.locationId}:${r.staffId}`)).size===rows.length);
export type ScheduleTarget=z.infer<typeof scheduleTargetSchema>;
