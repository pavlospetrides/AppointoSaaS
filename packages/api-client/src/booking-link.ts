export function canonicalBookingUrl(configured:string|null,slug:string,browserOrigin:string):string|null{
 if(!configured||!slug||slug.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return null;
 try{
  const site=new URL(configured),browser=new URL(browserOrigin);
  if(!['http:','https:'].includes(site.protocol)||site.username||site.password)return null;
  const local=(host:string)=>host==='localhost'||host==='[::1]'||host==='0.0.0.0'||/^127\./.test(host);
  if(local(site.hostname)&&!local(browser.hostname))return null;
  return `${site.origin}/book/${encodeURIComponent(slug)}`;
 }catch{return null;}
}
