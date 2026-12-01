/** Presentation/input helpers only; SQL independently validates authoritative mutations. */
export function eurosToCents(input:string):number {
  const value=input.trim().replace(',','.');
  if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(value))throw new Error('VALIDATION');
  const [whole,fraction='']=value.split('.');const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if(!Number.isSafeInteger(cents)||cents>100000000)throw new Error('VALIDATION');return cents;
}
const cyprusFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Nicosia',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function cyprusLocalToUtc(local:string,offsetMinutes?:number):string {
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local))throw new Error('VALIDATION');
  const base=Date.parse(`${local}:00Z`);
  if(!Number.isFinite(base)||new Date(base).toISOString().slice(0,16)!==local)throw new Error('VALIDATION');
  const offsets=offsetMinutes===undefined?[120,180]:[offsetMinutes];
  const matches=offsets.filter(offset=>[120,180].includes(offset)).map(offset=>new Date(base-offset*60000)).filter(date=>cyprusFormat.format(date).replace(' ','T')===local);
  if(matches.length!==1)throw new Error('INVALID_OR_AMBIGUOUS_LOCAL_TIME');return matches[0]!.toISOString();
}
