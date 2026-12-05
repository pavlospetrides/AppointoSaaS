/** Byte bound applies while streaming, including requests without Content-Length. */
export async function readInsightsJson(request:Request):Promise<unknown>{
 const reader=request.body?.getReader();if(!reader)throw new Error('VALIDATION');
 let bytes=0,raw='';const decoder=new TextDecoder();
 for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>8000){await reader.cancel();throw new Error('TOO_LARGE');}raw+=decoder.decode(value,{stream:true});}
 raw+=decoder.decode();return JSON.parse(raw);
}
