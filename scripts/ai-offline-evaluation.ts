/** Zero-network evaluation. Historical files are read-only; outputs use a new
 * path. Search-ready measures intent, never recreated historical availability. */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import console from 'node:console';
import {aiFiltersSchema,type AiFilters,type AiRequest} from '../packages/contracts/src/ai-search.ts';
import {createHybridAdapter,intentSchema,reconcileHybridIntent,resolveIntent} from '../supabase/functions/_shared/ai-search.ts';
import {containsSensitiveData,isPublicSearchLanguage} from '../supabase/functions/_shared/ai-handler.ts';
import {dataset} from './ai-live-dataset.ts';

const empty=Object.fromEntries(Object.keys(intentSchema.shape).map(k=>[k,k==='clearFields'?[]:null]));
const base=aiFiltersSchema.parse({...Object.fromEntries(Object.keys(aiFiltersSchema.shape).map(k=>[k,null])),timeFrom:'00:00',timeTo:'24:00',sort:'earliest',limit:10});
const hash=(path:string)=>createHash('sha256').update(readFileSync(path)).digest('hex');
const score=(rows:{correct:boolean}[])=>({correct:rows.filter(r=>r.correct).length,total:rows.length,percent:rows.length?100*rows.filter(r=>r.correct).length/rows.length:0});
function exact(a:AiFilters|null,b:AiFilters|null){return a===null||b===null?a===b:Object.keys(base).every(k=>a[k as keyof AiFilters]===b[k as keyof AiFilters]);}
async function interpret(request:AiRequest,now:Date){
 if(containsSensitiveData(JSON.stringify(request))||!isPublicSearchLanguage(request))return {filters:null,reason:'unsupported',ready:false};
 const patch=await createHybridAdapter(async()=>empty)(request,now,new AbortController().signal);
 const value=resolveIntent(patch,request.previousFilters,now,request.message);
 return {filters:value.filters??value.partialFilters??request.previousFilters??null,reason:value.reason,ready:Boolean(value.filters)};
}
type Recorded={conversation:string;turn:number;input:string;locale:'en'|'el';expected:{status:string;filters:AiFilters};provider?:{syntheticIntent?:unknown}};
const historicalPath='docs/evaluations/2026-12-04-expanded-raw.json';
const historical=JSON.parse(readFileSync(historicalPath,'utf8')) as {cases:Recorded[]};
const replay:Record<string,unknown>[]=[];
const controlledReplay:Record<string,unknown>[]=[];
const sequential=new Map<string,AiFilters>();
const intended=new Map<string,AiFilters>();
for(const row of historical.cases){
 const initial={...base,businessId:row.expected.filters.businessId};
 const prior=sequential.get(row.conversation)??initial;
 const goldPrior=intended.get(row.conversation)??initial;
 intended.set(row.conversation,row.expected.filters);
 if(!row.provider?.syntheticIntent){replay.push({conversation:row.conversation,turn:row.turn,observable:false,correct:false});continue;}
 for(const [previous,target] of [[prior,replay],[goldPrior,controlledReplay]] as const){
  const request:AiRequest={message:row.input,locale:row.locale,previousFilters:previous};
  const patch=reconcileHybridIntent(row.provider.syntheticIntent,request,new Date('2026-12-04T10:00:00Z'));
  const value=resolveIntent(patch,previous,new Date('2026-12-04T10:00:00Z'),row.input);
  const state=value.filters??value.partialFilters??previous;
  const correct=exact(state,row.expected.filters)&&Boolean(value.filters)===(row.expected.status!=='clarification');
  target.push({conversation:row.conversation,turn:row.turn,observable:true,correct,reason:value.reason,filters:state});
  if(target===replay)sequential.set(row.conversation,state);
 }
}
const development:{id:string;turn:number;correct:boolean}[]=[];
for(const conversation of dataset){
 let previous:AiFilters|null=null,gold=base;
 for(const [turn,test] of conversation.turns.entries()){
  const {day,endDay,...fields}=test.expected;
  gold={...gold,...fields,...(day===undefined?{}:{dateFrom:`2026-12-${String(4+day).padStart(2,'0')}`,dateTo:`2026-12-${String(4+(endDay??day)).padStart(2,'0')}`})};
  const value=await interpret({message:test.text,locale:conversation.locale,previousFilters:previous},new Date('2026-12-04T10:00:00Z'));
  development.push({id:conversation.id,turn,correct:exact(value.filters,gold)&&value.ready===(test.status!=='clarification')});previous=value.filters;
 }
}
type IndependentCase={id:string;message:string;previousFilters?:Partial<AiFilters>;expected?:Partial<AiFilters>;reason?:string;language:string};
const independentPath=process.argv[2]??'docs/evaluations/2026-12-05-ai-independent.json';
const independent=JSON.parse(readFileSync(independentPath,'utf8')) as {cases:IndependentCase[]};
const independentRows=[];
for(const row of independent.cases){
 const previous=row.previousFilters?aiFiltersSchema.parse({...base,...row.previousFilters}):null;
 const request:AiRequest={message:row.message,locale:row.language==='Greek'?'el':'en',previousFilters:previous};
 const actual=await interpret(request,new Date('2026-12-05T22:30:00Z'));
 const expected=['ambiguity','unsupported'].includes(row.reason??'')?previous:aiFiltersSchema.parse({...base,...previous,...row.expected});
 const reason=row.reason??'';
 independentRows.push({id:row.id,language:row.language,correct:exact(actual.filters,expected)&&actual.reason===reason,actual,expected,expectedReason:reason});
}
const sourcePaths=['supabase/functions/_shared/ai-intent.ts','supabase/functions/_shared/ai-search.ts','supabase/functions/_shared/ai-handler.ts'];
const report={
 generatedAt:new Date().toISOString(),networkCalls:0,providerCalls:0,additionalSpendEur:0,
 historicalLive:{initial:{correct:5,total:10},expanded:{correct:24,total:41},frozenHoldout:{correct:12,total:16},observedOfferFidelity:{correct:19,total:19},unchanged:true},
 replay:{sequentialObserved:score(replay.filter(r=>r.observable) as {correct:boolean}[]),conservativeAll41:score(replay as {correct:boolean}[]),controlledIntendedPrior:score(controlledReplay as {correct:boolean}[]),missingRawOutputs:historical.cases.length-controlledReplay.length,initialRawReplayUnavailable:10,rows:replay},
 deterministicDevelopment:{...score(development),rows:development},
 independent:{...score(independentRows),fixtureSha256:hash(independentPath),referenceNow:'2026-12-05T22:30:00Z',rows:independentRows},
 historicalEvidenceSha256:Object.fromEntries([historicalPath,'docs/evaluations/2026-12-04-expanded-scored.json','docs/evaluations/2026-12-04-initial-raw.json'].map(path=>[path,hash(path)])),
 sourceSha256:Object.fromEntries(sourcePaths.map(path=>[path,hash(path)])),
 futureLiveSealedSha256:hash('docs/evaluations/2026-12-10-ai-future-live-sealed.json'),
 limitations:['Offline intent/readiness only; no historical availability recreated. Results vs no_results requires real canonical inventory and is excluded from intent readiness.','Sequential replay cannot recover two missing raw outputs; all41 conservatively counts them as failures. Controlled replay uses intended prior state and isolates each recorded patch.','Initial10 raw tool outputs were not retained and are not reconstructed from final filters.','Independent fixture is independently authored by another agent in the same model family, frozen before parser implementation and opened only after source freeze; it is small and not a population-wide benchmark.','Production model fallback can classify clarification but cannot authorize unrecognized field updates; unfamiliar public wording stays unresolved.','No live model quality, latency, cost or device claims follow from these offline scores.'],
};
writeFileSync('docs/evaluations/2026-12-10-ai-offline.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({historicalLive:report.historicalLive,replay:{sequentialObserved:report.replay.sequentialObserved,conservativeAll41:report.replay.conservativeAll41,controlledIntendedPrior:report.replay.controlledIntendedPrior,missingRawOutputs:report.replay.missingRawOutputs},deterministicDevelopment:score(development),independent:score(independentRows),independentFailures:independentRows.filter(r=>!r.correct).map(r=>r.id)},null,2));
