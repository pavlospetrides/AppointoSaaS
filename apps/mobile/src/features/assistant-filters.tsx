import {useState} from 'react';
import {aiFiltersSchema} from '@rantelio/contracts';
import type {AiFilters} from '@rantelio/contracts';
import {emptyAiFilters} from '@rantelio/api-client';
import {assistantCopy,money} from '@rantelio/i18n';
import {eurosToCents} from '@rantelio/domain';
import {usePreview} from '../lib/preview-context';
import {Action,Chip,Field,Label,Notice,Panel,Row} from '../components/ui';
export function FilterSummary({filters}:{filters:AiFilters}){
 const {locale}=usePreview();const c=assistantCopy[locale];
 return <Panel><Label kind="small">{c.filters}</Label>{Object.entries(filters).filter(([k,v])=>v!==null&&k!=='cursor'&&k!=='limit').map(([k,v])=><Label selectable key={k} kind="small">{c.fields[k as keyof typeof c.fields]}: {k==='maxPriceCents'?money(Number(v),locale):String(v)}</Label>)}</Panel>;
}
export function AssistantFilters({initial,busy,onApply,onClose}:{initial:AiFilters|null;busy:boolean;onApply:(f:AiFilters)=>void;onClose:()=>void}){
 const {locale,t}=usePreview();const c=assistantCopy[locale];const [draft,setDraft]=useState(initial??emptyAiFilters());const [budget,setBudget]=useState(initial?.maxPriceCents===null||initial?.maxPriceCents===undefined?'':String(initial.maxPriceCents/100));const [invalid,setInvalid]=useState(false);
 const apply=()=>{try{const f=aiFiltersSchema.parse({...draft,maxPriceCents:budget===''?null:eurosToCents(budget),cursor:null});onApply(f);setInvalid(false);}catch{setInvalid(true);}};
 const textKeys=['service','category','city','district','dateFrom','dateTo','timeFrom','timeTo','businessId','staffId','serviceId','categoryId'] as const;
 return <Panel><Label kind="title">{c.edit}</Label>{textKeys.map(k=><Field key={k} editable={!busy} label={c.fields[k]} value={draft[k]??''} maxLength={k.endsWith('Id')?36:100} placeholder={k.startsWith('date')?'YYYY-MM-DD':k.startsWith('time')?'HH:mm':undefined} autoCapitalize="none" onChangeText={value=>setDraft(d=>({...d,[k]:value||null}))}/>)}
 <Field label={c.fields.maxPriceCents} value={budget} onChangeText={setBudget} editable={!busy} keyboardType="decimal-pad" maxLength={12}/>
 <Label>{c.fields.sort}</Label><Row>{(['earliest','price'] as const).map(sort=><Chip key={sort} title={sort==='earliest'?t.bookingTime:c.fields.maxPriceCents} selected={draft.sort===sort} disabled={busy} onPress={()=>setDraft(d=>({...d,sort}))}/>)}</Row>
 {invalid&&<Notice>{c.invalid}</Notice>}<Action title={c.apply} onPress={apply} disabled={busy}/><Action title={c.clear} secondary disabled={busy} onPress={()=>{setDraft(emptyAiFilters());setBudget('');setInvalid(false);}}/><Action title={c.cancel} secondary onPress={onClose}/></Panel>;
}
