/** Deadlines settle even when native work ignores AbortSignal. Late results cannot mutate UI. */
export class PhotoTask{
 readonly controller=new AbortController();
 readonly signal=this.controller.signal;
 reason='CANCELLED';
 stage='starting';
 private timer:ReturnType<typeof setTimeout>;
 private parentAbort?:()=>void;
 constructor(ms=60000,private changed:(stage:string)=>void=()=>{},private parent?:AbortSignal){
  this.timer=setTimeout(()=>this.cancel('TIMEOUT'),ms);
  if(parent){this.parentAbort=()=>this.cancel();parent.addEventListener('abort',this.parentAbort);if(parent.aborted)this.cancel();}
 }
 ensure(){if(this.signal.aborted)throw Error(this.reason);}
 cancel(reason='CANCELLED'){this.reason=reason;if(!this.signal.aborted)this.controller.abort();}
 finish(){clearTimeout(this.timer);if(this.parentAbort)this.parent?.removeEventListener('abort',this.parentAbort);this.cancel();}
 step<T>(stage:string,work:()=>PromiseLike<T>|T,ms=12000,late?:(result:T)=>void):Promise<T>{
  this.ensure();this.stage=stage;this.changed(stage);
  return new Promise<T>((resolve,reject)=>{
   let settled=false;
   const cleanup=()=>{clearTimeout(timer);this.signal.removeEventListener('abort',abort);};
   const abort=()=>{if(settled)return;settled=true;cleanup();reject(Error(this.reason));};
   const timer=setTimeout(()=>this.cancel('TIMEOUT'),ms);
   this.signal.addEventListener('abort',abort);
   Promise.resolve().then(()=>{this.ensure();return work();}).then(value=>{if(settled){try{late?.(value);}catch{/* Native cleanup may already have released it. */}return;}settled=true;cleanup();resolve(value);},error=>{if(settled)return;settled=true;cleanup();reject(error);});
  });
 }
}
