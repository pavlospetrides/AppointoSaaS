/** Enforce the byte budget while streaming, including without Content-Length. */
export async function readBoundedJson(request:Request,maxBytes=8000):Promise<unknown>{
 const reader=request.body?.getReader();if(!reader)throw new Error('VALIDATION');
 let bytes=0,raw='';const decoder=new TextDecoder();
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes){await reader.cancel();throw new Error('TOO_LARGE');}raw+=decoder.decode(value,{stream:true});}
  raw+=decoder.decode();return JSON.parse(raw);
 }finally{reader.releaseLock();}
}
