const listeners=new Set<()=>void>();
export function invalidateAccount(){for(const listener of listeners)listener();}
export function subscribeAccount(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
