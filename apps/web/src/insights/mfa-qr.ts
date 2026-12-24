export function mfaQrSource(qr:string):string {
 const match=/^data:image\/svg\+xml((?:;[^,]*)?),([\s\S]*)$/i.exec(qr);
 if(match&&/;base64$/i.test(match[1]!)){
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(match[2]!))throw new Error('INVALID_QR');
  return qr;
 }
 const payload=match?match[2]!:qr;
 // auth-js prefixes raw SVG; already escaped SVG must not be double encoded.
 const svg=payload.trimStart().startsWith('<')?payload:decodeURIComponent(payload);
 if(!/^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(svg))throw new Error('INVALID_QR');
 return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
