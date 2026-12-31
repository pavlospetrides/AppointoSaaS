// Exercise the installed SDK encoder, not a mocked server or a copied encoder.
import {convertFormDataAsync} from '../../../node_modules/expo/src/winter/fetch/convertFormData';
const form=(value:unknown)=>({entries:()=>[['file',value]]}) as unknown as FormData;
it('reproduces rejection of the former URI descriptor before any HTTP request',async()=>{
 await expect(convertFormDataAsync(form({uri:'file:///photo.jpg',type:'image/jpeg',name:'photo.jpg'}))).rejects.toThrow('Unsupported FormDataPart implementation');
});
it.each(['image/jpeg','image/png'])('encodes a byte-readable file with its correct MIME as %s',async type=>{
 const name=type==='image/png'?'photo.png':'photo.jpg';
 const bytes=new Uint8Array([0x50,0x49,0x58,0x45,0x4c,0x53]);
 const encoded=await convertFormDataAsync(form({name,type,bytes:async()=>bytes}));
 const body=new TextDecoder().decode(encoded.body);
 expect(body).toContain(`filename="${name}"`);expect(body).toContain(`content-type: ${type}`);expect(body).toContain('PIXELS');
});
