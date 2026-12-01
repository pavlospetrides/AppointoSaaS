export type SecureKeyValue = { get:(key:string)=>Promise<string | null>; set:(key:string,value:string)=>Promise<void>; remove:(key:string)=>Promise<void> };
type Manifest = { slot:'a' | 'b'; count:number };
const MAX_CHUNKS = 64;
const queues = new Map<string,Promise<unknown>>();
function manifest(value:string | null):Manifest | null {
  try { const parsed = JSON.parse(value ?? 'null') as Manifest | null; return parsed && ['a','b'].includes(parsed.slot) && Number.isInteger(parsed.count) && parsed.count > 0 && parsed.count <= MAX_CHUNKS ? parsed : null; } catch { return null; }
}
/** Double-buffered, manifest-last commits; never puts a large session in one Keychain item. */
export function createSecureSessionStorage(kv:SecureKeyValue, namespace = 'rantelio.auth.v1') {
  function locked<T>(key:string, task:()=>Promise<T>):Promise<T> {
    const previous = queues.get(key) ?? Promise.resolve();
    const next = previous.catch(()=>undefined).then(task);
    queues.set(key,next);
    void next.finally(()=>{ if (queues.get(key) === next) queues.delete(key); }).catch(()=>undefined);
    return next;
  }
  function prefix(key:string) { if (!/^[A-Za-z0-9._-]+$/.test(key)) throw new Error('Invalid secure storage key.'); return `${namespace}.${key}`; }
  async function clearSlot(base:string, slot:'a' | 'b') {
    const results = await Promise.allSettled(Array.from({ length:MAX_CHUNKS },(_,i)=>kv.remove(`${base}.${slot}.${i}`)));
    if (results.some(result=>result.status === 'rejected')) throw new Error('Secure session cleanup failed.');
  }
  return {
    getItem:(key:string)=>{ const base=prefix(key); return locked(base,async()=>{
      const current = manifest(await kv.get(`${base}.head`));
      if (!current) return null;
      const parts = await Promise.all(Array.from({ length:current.count },(_,i)=>kv.get(`${base}.${current.slot}.${i}`)));
      return parts.every((part):part is string=>part !== null) ? parts.join('') : null;
    }); },
    setItem:(key:string,value:string)=>{ const base=prefix(key); return locked(base,async()=>{
      const characters = Array.from(value); const count = Math.ceil(characters.length/400);
      if (!count || count > MAX_CHUNKS) throw new Error('Secure session exceeds the supported size.');
      const current = manifest(await kv.get(`${base}.head`)); const slot = current?.slot === 'a' ? 'b':'a';
      await clearSlot(base,slot);
      try {
        for (let i=0;i<count;i++) await kv.set(`${base}.${slot}.${i}`,characters.slice(i*400,(i+1)*400).join(''));
        await kv.set(`${base}.head`,JSON.stringify({ slot,count }));
      } catch { await clearSlot(base,slot).catch(()=>undefined); throw new Error('Secure session persistence failed.'); }
      // Old encrypted buffer is unreachable after commit; cleanup failure is surfaced.
      if (current) await clearSlot(base,current.slot);
    }); },
    removeItem:(key:string)=>{ const base=prefix(key); return locked(base,async()=>{
      const results = await Promise.allSettled([kv.remove(`${base}.head`),clearSlot(base,'a'),clearSlot(base,'b')]);
      if (results.some(result=>result.status === 'rejected')) throw new Error('Secure logout cleanup failed.');
    }); },
  };
}
