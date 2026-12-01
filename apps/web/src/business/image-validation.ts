import sharp from 'sharp';
export const MAX_IMAGE_BYTES=5242880;
/** Decode all pixels, reject truncation/animation, re-encode and strip EXIF/location metadata. */
export async function validateBusinessImage(input:Uint8Array,declaredMime:string){
  if(!input.length || input.length>MAX_IMAGE_BYTES)throw new Error('INVALID_IMAGE');
  const types={jpeg:'image/jpeg',png:'image/png',webp:'image/webp'} as const;
  if(!Object.values(types).includes(declaredMime as typeof types[keyof typeof types]))throw new Error('INVALID_IMAGE');
  try{
    const image=sharp(input,{failOn:'warning',limitInputPixels:24000000});
    const meta=await image.metadata();
    if(!meta.format || !(meta.format in types) || (meta.pages??1)!==1)throw new Error('INVALID_IMAGE');
    const format=meta.format as keyof typeof types;
    if(types[format]!==declaredMime)throw new Error('INVALID_IMAGE');
    const bytes=await image.rotate().toFormat(format).toBuffer();
    if(bytes.length>MAX_IMAGE_BYTES)throw new Error('INVALID_IMAGE');
    return {bytes,mimeType:types[format],extension:format==='jpeg'?'jpg':format};
  }catch{throw new Error('INVALID_IMAGE');}
}
