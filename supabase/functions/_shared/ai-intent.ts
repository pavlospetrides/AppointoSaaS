import type {AiFilters} from '../../../packages/contracts/src/ai-search.ts';

/** Small public-search grammar. Matched spans, not sentence fixtures, establish
 * field provenance; unconsumed words prevent deterministic completion. */
export const normalizeIntentText=(text:string)=>text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ').trim();
type Patch=Partial<AiFilters>&{weekday?:number;clearFields:string[];clarification?:'ambiguity';relativeDay?:'today'|'tomorrow'|'day_after_tomorrow'};
const boundary=(source:string)=>new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`,'gu');
const services:Record<string,string[]>={haircut:['haircut','haircuts','hair cut','barber','kourema','kouremata','κουρεμα','κουρειο'],manicure:['manicure','manikiour','manikioyr','μανικιουρ'],pedicure:['pedicure','pentikiour','pedikiour','πεντικιουρ'],massage:['massage','masaz','masage','μασαζ'],facial:['facial'], 'beard trim':['beard trim','γενια'],yoga:['yoga','γιογκα'],pilates:['pilates','πιλατες'],cleaning:['cleaning','καθαρισμος'],tutoring:['tutoring']};
const cities:Record<string,string[]>={Limassol:['limassol','lemeso','lemesos','lemesou','λεμεσο','λεμεσος','λεμεσου'],Nicosia:['nicosia','lefkosia','lefkosias','leykosia','leykwsia','λευκωσια','λευκωσιας'],Larnaca:['larnaca','larnaka','λαρνακα'],Paphos:['paphos','pafos','παφος','παφο','παφου'],Famagusta:['famagusta','ammochostos','αμμοχωστος','αμμοχωστο']};
const weekdays=[['sunday','sun','κυριακη','kyriaki'],['monday','mon','δευτερα','deutera','deftera'],['tuesday','tue','τριτη','triti'],['wednesday','wed','τεταρτη','tetarti'],['thursday','thu','πεμπτη','pempti'],['friday','fri','παρασκευη','paraskevi'],['saturday','sat','σαββατο','savvato']];
export function parseDeterministicIntent(message:string,now:Date){
 const original=normalizeIntentText(message);let text=original,ambiguous=false,found=false;
 const patch:Patch={clearFields:[]};
 if(['next page','more results','περισσοτερα αποτελεσματα'].includes(original))return {patch,complete:true,ambiguous:false,remaining:''};
 const set=(key:keyof Patch,value:unknown)=>{if((key in patch&&patch[key]!==value)||patch.clearFields.includes(key))ambiguous=true;Object.assign(patch,{[key]:value});found=true;};
 const take=(pattern:RegExp,callback:(match:RegExpExecArray)=>void)=>{text=text.replace(pattern,(...args:unknown[])=>{const match=args.slice(0,-2) as unknown as RegExpExecArray;callback(match);return ' ';});};
 // Alternatives and negations cannot be reduced to one conjunction of filters.
 // Explicit removals are consumed first so "no budget limit" remains supported.
 const removal='(?:remove|clear|reset|χωρις|αφαιρεσε|βγαλε|vgale|afairese|xoris|without|no)\\s+(?:(?:the|το|τη|την)\\s+)?';
 const removals:Record<string,string[]>={maxPriceCents:['budget limit','budget','price','οριο','τιμη'],city:['city','πολη'],service:['service','υπηρεσια'],time:['time constraints','time limits','time','ωρα']};
 for(const [field,terms] of Object.entries(removals))take(boundary(removal+`(?:${terms.join('|')})`),()=>{patch.clearFields.push(...(field==='time'?['timeFrom','timeTo']:[field]));found=true;});
 if(boundary('or|η|ειτε|not|οχι|oxi|instead of').test(text))ambiguous=true;
 // Units are mandatory. Decimal conversion uses integer digits, never a float
 // multiplication that could round an exact euro amount incorrectly.
 take(boundary('(?:(?:€|eur)\\s*(\\d{1,7}(?:[.,]\\d{1,2})?)|(\\d{1,7}(?:[.,]\\d{1,2})?)\\s*(euros?|eur|evro|eyrw|eyrv|ευρω|ευρο|cents))'),m=>{
  const amount=m[1]??m[2]!,[whole,fraction='']=amount.replace(',','.').split('.');
  const cents=m[3]==='cents'?Number(amount):Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if(!Number.isSafeInteger(cents)||cents>100000000||patch.clearFields.includes('maxPriceCents'))ambiguous=true;
  set('maxPriceCents',cents);
 });
 take(boundary('\\d{4}-\\d{2}-\\d{2}'),m=>{
  if(patch.dateFrom){if(patch.dateTo!==patch.dateFrom)ambiguous=true;patch.dateTo=m[0];}
  else{set('dateFrom',m[0]);set('dateTo',m[0]);}
 });
 const relative=[['today','simera','σημερα'],['tomorrow','avrio','avrioo','αυριο'],['day after tomorrow','methavrio','methaurio','μεθαυριο']];
 // Longest phrases first; otherwise "tomorrow" consumes half a relative date.
 for(const offset of [2,1,0])take(boundary(relative[offset]!.join('|')),()=>{
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Nicosia',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const expected=new Date(Date.parse(day)+offset*86400000).toISOString().slice(0,10);
  if(patch.dateFrom&&patch.dateFrom!==expected)ambiguous=true;
  set('relativeDay',(['today','tomorrow','day_after_tomorrow'] as const)[offset]);
 });
 for(const [day,terms] of weekdays.entries())take(boundary(terms.join('|')),()=>set('weekday',day));
 if(patch.weekday!==undefined&&!patch.dateFrom&&!patch.relativeDay){
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Nicosia',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  let offset=(patch.weekday-new Date(day).getUTCDay()+7)%7;
  if(boundary('next').test(original)&&offset===0)offset=7;
  const date=new Date(Date.parse(day)+offset*86400000).toISOString().slice(0,10);
  patch.dateFrom=date;patch.dateTo=date;
 }
 for(const [key,aliases] of [['service',services],['city',cities]] as const)for(const [canonical,terms] of Object.entries(aliases))take(boundary(terms.join('|')),()=>set(key,canonical));
 const time='(\\d{1,2})(?::([0-9]{2}))?(?:\\s*(am|pm|πμ|μμ))?';
 const qualifier='(?:\\s+(?:(?:in the|to|το)\\s+)?(morning|afternoon|evening|proi|apogevma|apogeuma|vradi|vrady|πρωι|απογευμα|βραδυ))?';
 const clock=(hour:string,minute:string|undefined,period:string|undefined,part:string|undefined)=>{
  let h=Number(hour);const m=Number(minute??0);
  if(h>23||m>59||(period&&(h<1||h>12))){ambiguous=true;return '00:00';}
  const pm=period==='pm'||period==='μμ'||Boolean(part&&!['morning','proi','πρωι'].includes(part));
  const am=period==='am'||period==='πμ'||Boolean(part&&['morning','proi','πρωι'].includes(part));
  if(pm&&am)ambiguous=true;
  if(pm&&h<12)h+=12;if(am&&h===12)h=0;
  // Established appointment-search convention retained from the existing
  // adapter: unqualified "after 4/6" means 16:00/18:00. Other bare hours clarify.
  if(!period&&!part&&minute===undefined){if(h>=1&&h<=7)h+=12;else ambiguous=true;}
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
 };
 take(boundary(`(?:between|from|απο|apo)\\s+${time}\\s+(?:and|to|until|εως|μεχρι|eos|mexri)\\s+${time}${qualifier}`),m=>{
  set('timeFrom',clock(m[1]!,m[2],m[3],m[7]));set('timeTo',clock(m[4]!,m[5],m[6],m[7]));
 });
 take(boundary(`(after|before|μετα|πριν|meta|prin)\\s+(?:(?:tis|stis|τις|στις)\\s+)?${time}${qualifier}`),m=>set(['after','μετα','meta'].includes(m[1]!)?'timeFrom':'timeTo',clock(m[2]!,m[3],m[4],m[5])));
 take(boundary('cheapest|φθηνοτερο'),()=>set('sort','price'));
 take(boundary('earliest'),()=>set('sort','earliest'));
 const filler=boundary('find|a|an|the|me|my|i|want|need|please|appointment|appointments|available|search|for|in|at|on|to|under|up|maximum|max|price|budget|make|change|it|instead|only|with|any|keep|same|and|from|between|next|this|vre|vres|ena|mia|gia|thelo|8elo|8elw|stin|sti|sto|tin|ton|tou|mou|apo|kai|mexri|eos|kane|allaxe|orio|timi|βρες|βρειτε|μου|ενα|μια|το|τη|την|στη|στην|στο|στον|για|θελω|παρακαλω|μεχρι|εως|απο|και|αντι|αλλαξε|κανε|οριο|τιμη|τιμης|κοστος|προτιμω');
 text=text.replace(filler,' ').replace(/[\s.,!?;€]/g,'');
 return {patch,complete:found&&!text,ambiguous,remaining:text};
}
