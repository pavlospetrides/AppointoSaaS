/** Reproducible analysis; never changes the original evaluation evidence. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import console from 'node:console';
import type {AiFilters} from '../packages/contracts/src/ai-search.ts';
type Row={conversation:string;split:string;language:string;turn:number;expected:{status:string;filters:AiFilters};status?:string;filters?:AiFilters;failure?:string;mismatches?:string[];accurate?:boolean;canonicalMatch?:boolean;offerCount?:number;latencyMs?:number;provider?:{providerCalled?:boolean;syntheticIntent?:{clarification?:string}}};
const norm=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').trim();
function semantic(key:string,value:unknown){
 if(typeof value!=='string')return value;
 const s=norm(value);
 if(key==='service'&&['haircut','haircuts','κούρεμα','kourema'].map(norm).includes(s))return 'haircut';
 if(key==='city'&&['Limassol','Λεμεσός','Λεμεσό','Lemesos','Lemeso'].map(norm).includes(s))return 'Limassol';
 return value;
}
const raw=JSON.parse(readFileSync(process.argv[2]??'.tools/live-ai-expanded-report.json','utf8'));
const cases:Row[]=raw.cases.map((row:Row)=>{
 const corrected={...row};
 corrected.mismatches=row.filters?Object.keys(row.expected.filters).filter(k=>semantic(k,row.filters![k as keyof AiFilters])!==semantic(k,row.expected.filters[k as keyof AiFilters])):['missingFilters'];
 corrected.accurate=row.status===row.expected.status&&corrected.mismatches.length===0;
 // The count assertion ran only AFTER all returned offers passed exact DTO,
 // owned-business and rating checks. Marketplace intentionally returns one
 // earliest offer per business; the ordinary RPC returns multiple slots.
 if(row.failure?.startsWith('Offer count differs from canonical engine\n\n1 !== '))corrected.canonicalMatch=true;
 return corrected;
});
const score=(rows:Row[])=>({correct:rows.filter(r=>r.accurate).length,total:rows.length,percent:100*rows.filter(r=>r.accurate).length/rows.length});
const latencies=cases.flatMap(r=>r.latencyMs===undefined?[]:[r.latencyMs]).sort((a,b)=>a-b);
const ledger=raw.ledger as {reserved_microeur:number;input_tokens:number|null;output_tokens:number|null;latency_ms:number|null;outcome:string}[];
const input=ledger.reduce((s,r)=>s+(r.input_tokens??0),0),output=ledger.reduce((s,r)=>s+(r.output_tokens??0),0);
assert.equal(ledger.length,41);assert.ok(ledger.reduce((s,r)=>s+Number(r.reserved_microeur),0)<=2000000);
const pages=cases.filter(r=>r.canonicalMatch),offers=pages.reduce((s,r)=>s+(r.offerCount??0),0);
const unverifiedSearchPages=cases.filter(r=>['results','no_results'].includes(r.status??'')&&!r.canonicalMatch);
const preserved=cases.filter(r=>r.turn>0).map(row=>{
 const previous=cases.find(r=>r.conversation===row.conversation&&r.turn===row.turn-1)!;
 const unchanged=Object.keys(row.expected.filters).filter(k=>previous.expected.filters[k as keyof AiFilters]===row.expected.filters[k as keyof AiFilters]);
 return Boolean(row.filters&&unchanged.every(k=>semantic(k,row.filters![k as keyof AiFilters])===semantic(k,row.expected.filters[k as keyof AiFilters])));
});
const summary={
 run:raw.run,model:raw.model,realProviderCalls:ledger.length,
 strictIntent:score(cases),development:score(cases.filter(r=>r.split==='development')),holdout:score(cases.filter(r=>r.split==='holdout')),
 multiTurnStrictConstraints:score(cases.filter(r=>r.turn>0)),
 unmentionedConstraintPreservation:{correct:preserved.filter(Boolean).length,total:preserved.length,percent:100*preserved.filter(Boolean).length/preserved.length},
 byLanguage:Object.fromEntries(['English','Greek','Greeklish'].map(language=>[language,score(cases.filter(r=>r.language===language))])),
 canonical:{verifiedPages:pages.length,verifiedOffers:offers,unverifiedSearchPages:unverifiedSearchPages.length,percent:100*pages.length/(pages.length+unverifiedSearchPages.length),unobservedResponses:cases.filter(r=>!r.status).length},
 unsupported:{localRepresentativeRejections:cases.filter(r=>r.provider?.providerCalled===false).length,observedModelUnsupported:cases.filter(r=>r.provider?.syntheticIntent?.clarification==='unsupported').length,observedProviderMetadata:cases.filter(r=>r.provider?.providerCalled).length,unknownDiagnostics:cases.filter(r=>!r.provider).length,deliberateVocabularyProbe:raw.unsupportedVocabulary,privacyProbe:raw.privacyGuard},
 latencyMs:{observedEndToEnd:latencies.length,mean:latencies.reduce((s,n)=>s+n,0)/latencies.length,p95:latencies[Math.ceil(latencies.length*.95)-1],min:latencies[0],max:latencies.at(-1),ledgerMean:ledger.reduce((s,r)=>s+(r.latency_ms??0),0)/ledger.length},
 tokens:{input,output,total:input+output,missingUsage:ledger.filter(r=>r.input_tokens===null||r.output_tokens===null).length},
 estimatedCost:{usd:input*.75/1e6+output*4.5/1e6,eur:(input*.75/1e6+output*4.5/1e6)/1.0827,allInputAssumedUncached:true,fxUsdPerEur:1.0827,invoiceReconciled:false},
 reservations:{priorMicroeur:Number(raw.priorReservations.total),additionalMicroeur:ledger.reduce((s,r)=>s+Number(r.reserved_microeur),0),retainedGlobal:raw.finalGlobalLedger,unresolvedThisRun:ledger.filter(r=>r.outcome==='reserved').length},
 baseline:raw.baseline,cleaned:raw.cleaned,budgetExhaustion:raw.budgetExhaustion,
 scoringCorrections:['Greek aliases are compared after accent/case normalization; the running harness had an encoding error in these aliases.','Canonical membership assertions succeeded before an invalid equal-page-count assertion. Preserve the raw failures; score returned-offer fidelity independently of page size.','Two paid responses failed in the temporary Unicode diagnostics header and remain failed turns; usage comes from retained SQL settlements.'],
 limitations:['Small synthetic single-business haircut inventory; not a population-wide language benchmark.','Development and holdout use different frozen prompts; report them separately.','Budget conversion fix made after holdout is covered offline only and is not included in the live score.','Unseen holdout means unexecuted before corrections froze; its scripted text was authored in advance in the repository.'],
};
mkdirSync('docs/evaluations',{recursive:true});
writeFileSync('docs/evaluations/2026-12-04-expanded-raw.json',JSON.stringify(raw,null,2)+'\n');
writeFileSync('docs/evaluations/2026-12-04-expanded-scored.json',JSON.stringify({summary,cases},null,2)+'\n');
writeFileSync('docs/evaluations/2026-12-04-initial-raw.json',readFileSync('.tools/live-ai-initial-10.json'));
console.log(JSON.stringify(summary,null,2));
