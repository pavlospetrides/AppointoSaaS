import {describe,it,expect} from 'vitest';
import {aiFiltersSchema} from '../packages/contracts/src/ai-search.ts';
import {intentSchema,resolveIntent} from '../supabase/functions/_shared/ai-search.ts';
const now=new Date('2026-12-04T10:00:00Z');
const patch=Object.fromEntries(Object.keys(intentSchema.shape).map(k=>[k,k==='clearFields'?[]:null]));
const partial=aiFiltersSchema.parse({...Object.fromEntries(Object.keys(aiFiltersSchema.shape).map(k=>[k,null])),service:'haircut',city:'Limassol',maxPriceCents:1500,timeFrom:'00:00',timeTo:'24:00',sort:'earliest',limit:10});
describe('real GPT-5.4 mini evaluation regressions',()=>{
 it.each([
  ['Make my budget 14 euros',1400],['Change the price to 27.35 euro',2735],
  ['Κάνε το όριο 18,50 ευρώ',1850],['31 evro',3100],['Budget 125 cents',125],
 ])('independently converts explicit budget-only amounts: %s',(message,maxPriceCents)=>{
  const previous={...partial,dateFrom:'2026-12-05',dateTo:'2026-12-05',timeFrom:'16:00'};
  expect(resolveIntent({...patch,maxPriceCents:14000},previous,now,message).filters).toEqual({...previous,maxPriceCents});
 });
 it('does not use a budget conversion to accept ambiguity, removals or unrelated changes',()=>{
  const previous={...partial,dateFrom:'2026-12-05',dateTo:'2026-12-05'};
  for(const delta of [{city:'Nicosia'},{relativeDay:'tomorrow'},{clearFields:['maxPriceCents']},{clarification:'ambiguity'}])expect(resolveIntent({...patch,...delta},previous,now,'23 euro').filters).toBeNull();
  expect(resolveIntent({...patch,clarification:'ambiguity'},previous,now,'14 or 20 euros').filters).toBeNull();
 });
 it.each(['Tomorrow','Αύριο','Avrio'])('does not repeat a resolved missing-date question for %s',message=>{
  const result=resolveIntent({...patch,clarification:'date'},partial,now,message);
  expect(result.filters).toEqual({...partial,dateFrom:'2026-12-05',dateTo:'2026-12-05'});
 });
 it.each(['Αύριο μετά τις 4 το απόγευμα','Avrio meta tis 4 apogevma','Tomorrow after 4 in the afternoon'])('enforces explicit unambiguous afternoon time when the model copies the previous default: %s',message=>{
  const result=resolveIntent({...patch,timeFrom:'00:00'},partial,now,message);
  expect(result.filters).toEqual({...partial,dateFrom:'2026-12-05',dateTo:'2026-12-05',timeFrom:'16:00'});
  expect(resolveIntent({...patch,maxPriceCents:2000},result.filters,now,'Make the budget 20 euros').filters).toEqual({...result.filters,maxPriceCents:2000});
 });
 it('also retains validated partial state if a missing field still needs clarification',()=>{
  const result=resolveIntent({...patch,clarification:'service'}, {...partial,service:null},now,'Avrio meta tis 4 apogevma');
  expect(result.filters).toBeNull();expect(result.partialFilters).toMatchObject({dateFrom:'2026-12-05',timeFrom:'16:00',service:null,maxPriceCents:1500});
 });
 it('does not suppress ambiguous or unsupported questions, alternatives, invalid hours or conflicting model times',()=>{
  expect(resolveIntent({...patch,clarification:'date'},partial,now,'Tomorrow or next week').filters).toBeNull();
  expect(resolveIntent({...patch,clarification:'ambiguity'},partial,now,'Tomorrow').filters).toBeNull();
  expect(resolveIntent({...patch,clarification:'unsupported'},partial,now,'Tomorrow').filters).toBeNull();
  for(const timeFrom of ['18:00','04:00'])expect(resolveIntent({...patch,timeFrom},partial,now,'Avrio meta tis 4 apogevma').filters).toBeNull();
  expect(resolveIntent(patch,partial,now,'Avrio meta tis 25 apogevma').filters).toBeNull();
 });
 it('keeps date-only and time-only protection against unrelated model changes',()=>{
  expect(resolveIntent({...patch,clarification:'date',maxPriceCents:9999},partial,now,'Tomorrow').filters).toBeNull();
  expect(resolveIntent({...patch,city:'Nicosia'},partial,now,'Meta tis 4 apogevma').filters).toBeNull();
  expect(resolveIntent({...patch,clearFields:['timeFrom']},partial,now,'Avrio meta tis 4 apogevma').filters).toBeNull();
 });
});
