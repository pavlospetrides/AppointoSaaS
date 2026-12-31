/** Decode pixels locally; the existing server validator remains authoritative. */
export async function prepareBrowserPhoto(file:File,cover=false,position=.5,signal?:AbortSignal):Promise<File>{
 if(signal?.aborted)throw Error('CANCELLED');
 if(!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)&&! /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name))throw Error('INVALID_IMAGE');
 if(file.size>40*1024*1024)throw Error('TOO_LARGE');
 const url=URL.createObjectURL(file),image=new window.Image();let timer:ReturnType<typeof setTimeout>|undefined;
 const deadline=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('TIMEOUT')),30000);signal?.addEventListener('abort',()=>reject(Error('CANCELLED')),{once:true});});
 try{
  image.src=url;await Promise.race([image.decode(),deadline]);
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>120000000)throw Error('TOO_LARGE');
  const width=cover?Math.min(image.naturalWidth,image.naturalHeight*16/9):image.naturalWidth,height=cover?width*9/16:image.naturalHeight;
  for(const edge of [1600,1024,640]){
   const scale=Math.min(1,edge/width,edge/height),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
   const context=canvas.getContext('2d');if(!context)throw Error('CONVERSION');
   context.drawImage(image,(image.naturalWidth-width)*position,(image.naturalHeight-height)*position,width,height,0,0,canvas.width,canvas.height);
   const png=file.type==='image/png',blob=await Promise.race([new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,png?'image/png':'image/jpeg',.8)),deadline]);
   if(blob&&blob.size>0&&blob.size<=5*1024*1024)return new File([blob],png?'photo.png':'photo.jpg',{type:blob.type});
  }
  throw Error('TOO_LARGE');
 }finally{clearTimeout(timer);URL.revokeObjectURL(url);}
}
