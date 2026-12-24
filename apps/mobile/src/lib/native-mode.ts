import type {IntentStorage} from '@rantelio/api-client';
import {nativeDiagnostic} from './native-diagnostics';
let actor:string|null=null,actorGeneration=0,navigation=0,tail=Promise.resolve();
export function nativeActorChanged(next:string|null){if(actor!==next){actor=next;actorGeneration++;navigation++;nativeDiagnostic('actor-change',{actorGeneration});}}
export function intentionalNavigation(reason:string){navigation++;nativeDiagnostic('navigation-intent',{reason,actorGeneration});}
export const modeTicket=()=>({actorGeneration,navigation});
export const modeTicketCurrent=(ticket:ReturnType<typeof modeTicket>,expectedActor:string)=>ticket.actorGeneration===actorGeneration&&ticket.navigation===navigation&&actor===expectedActor;
export const professionalBusinessKey=(id:string)=>`rantelio.business.${id}`;
export const professionalModeKey=(id:string)=>`rantelio.mode.${id}`;
/** An explicit customer transition queues behind an already-started business write. */
export function writeNativeMode(storage:IntentStorage,id:string,mode:'business'|'customer',valid:()=>boolean,businessId?:string){
 const ticket=modeTicket();
 const run=async()=>{if(!valid()||!modeTicketCurrent(ticket,id))return false;await storage.setItem(professionalModeKey(id),mode);if(!valid()||!modeTicketCurrent(ticket,id))return false;if(businessId)await storage.setItem(professionalBusinessKey(id),businessId);nativeDiagnostic('mode-saved',{mode,actorGeneration});return valid()&&modeTicketCurrent(ticket,id);};
 const result=tail.then(run,run);tail=result.then(()=>{},()=>{});return result;
}
