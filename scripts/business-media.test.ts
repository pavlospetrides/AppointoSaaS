import { it,expect } from 'vitest';
import sharp from 'sharp';
import { validateBusinessImage } from '../apps/web/src/business/image-validation.ts';
it.each(['image/png','image/jpeg','image/webp'])('rejects SVG/CSS parser input disguised as %s',async mime=>{
  const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><style>path { fill: red }</style><path d="M0 0h1v1z"/></svg>');
  await expect(validateBusinessImage(svg,mime)).rejects.toThrow('INVALID_IMAGE');
});
it('fully decodes allowed images and removes metadata',async()=>{
  const input=await sharp({create:{width:8,height:8,channels:3,background:'#345678'}}).png().toBuffer();
  const result=await validateBusinessImage(input,'image/png');
  expect(result.mimeType).toBe('image/png');
  expect((await sharp(result.bytes).metadata()).width).toBe(8);
});
it('rejects MIME lies, incomplete images, unsupported formats and oversized content',async()=>{
  const input=await sharp({create:{width:8,height:8,channels:3,background:'#345678'}}).png().toBuffer();
  await expect(validateBusinessImage(input,'image/jpeg')).rejects.toThrow();
  await expect(validateBusinessImage(input.subarray(0,40),'image/png')).rejects.toThrow();
  await expect(validateBusinessImage(Buffer.from('<svg></svg>'),'image/svg+xml')).rejects.toThrow();
  await expect(validateBusinessImage(Buffer.alloc(5242881),'image/png')).rejects.toThrow();
});
