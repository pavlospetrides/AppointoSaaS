import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import type {ImagePickerAsset} from 'expo-image-picker';
export const MAX_PHOTO_BYTES=5*1024*1024;
export type PreparedPhoto={uri:string;mimeType:'image/jpeg'|'image/png';fileName:string;fileSize:number};
/** Decode and encode pixels; HEIC bytes are never merely renamed. */
export async function prepareBusinessPhoto(asset:ImagePickerAsset,cover=false):Promise<PreparedPhoto>{
 const mime=asset.mimeType?.toLowerCase(),extension=asset.fileName?.split('.').pop()?.toLowerCase();
 if(mime?!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(mime):!['jpg','jpeg','png','webp','heic','heif'].includes(extension??''))throw Error('INVALID_IMAGE');
 if((asset.fileSize??0)>40*1024*1024||asset.width*asset.height>120000000)throw Error('TOO_LARGE');
 const png=mime==='image/png'||!mime&&extension==='png';
 try{for(const edge of [1600,1024,640]){
  const context=ImageManipulator.manipulate(asset.uri,{maxWidth:edge,maxHeight:edge});
  let width=asset.width,height=asset.height;
  if(cover){const source=await context.renderAsync();width=Math.min(source.width,source.height*16/9);height=width*9/16;context.crop({originX:(source.width-width)/2,originY:(source.height-height)/2,width,height});source.release();}
  context.resize(width>=height?{width:Math.min(edge,width)}:{height:Math.min(edge,height)});
  const image=await context.renderAsync(),result=await image.saveAsync({format:png?SaveFormat.PNG:SaveFormat.JPEG,compress:.8,base64:true});image.release();context.release();
  if(!result.base64)throw Error('CONVERSION');const size=result.base64.length*3/4-(result.base64.endsWith('==')?2:result.base64.endsWith('=')?1:0);
  if(size>0&&size<=MAX_PHOTO_BYTES)return {uri:result.uri,mimeType:png?'image/png':'image/jpeg',fileName:png?'photo.png':'photo.jpg',fileSize:size};
 }throw Error('TOO_LARGE');}catch(error){if(error instanceof Error&&error.message==='TOO_LARGE')throw error;throw Error('CONVERSION');}
}
