/** Local production-build lab measurements; never a production capacity claim. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile,stat,mkdir,writeFile,readdir} from 'node:fs/promises';
import {resolve,extname,sep,join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {gzipSync} from 'node:zlib';
import {chromium,type Page} from '@playwright/test';

const root=process.cwd(),mobileRoot=resolve(root,'apps/mobile/dist');
const output=process.argv[2]??'.tools/stage17-web-performance.json';
const selectedPlatform=process.argv[3];
assert.ok(selectedPlatform===undefined||['web','expo-static'].includes(selectedPlatform),'Use web or expo-static for an affected-platform repeat');
assert.ok(resolve(root,output).startsWith(resolve(root,'.tools')+sep),'Report must stay in ignored .tools');
const mime:Record<string,string>={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
const staticServer=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url??'/','http://127.0.0.1').pathname);
  const file=resolve(mobileRoot,`.${pathname==='/'?'/index.html':pathname}`);
  if(!file.startsWith(mobileRoot+sep)){res.writeHead(403).end();return;}
  let candidate=file;
  try{if(!(await stat(candidate)).isFile())candidate=join(candidate,'index.html');}
  catch{candidate=extname(file)?file:`${file}.html`;}
  const bytes=await readFile(candidate);res.writeHead(200,{'Content-Type':mime[extname(candidate)]??'application/octet-stream','Cache-Control':'public, max-age=3600'}).end(bytes);
 }catch{res.writeHead(404).end();}
});
const child=spawn(process.execPath,[join(root,'node_modules/next/dist/bin/next'),'start','-p','3100','-H','127.0.0.1'],{cwd:join(root,'apps/web'),stdio:['ignore','pipe','pipe'],env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'}});
let serverErrors='';child.stdout.on('data',()=>{});child.stderr.on('data',chunk=>{serverErrors+=String(chunk).slice(0,2000);});
const stats=(values:number[])=>{const sorted=[...values].sort((a,b)=>a-b);const mid=Math.floor(sorted.length/2);return {samples:values.length,mean:values.reduce((sum,n)=>sum+n,0)/values.length,median:sorted.length%2?sorted[mid]:(sorted[mid-1]!+sorted[mid]!)/2,p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1)};};
async function bundleSizes(directory:string):Promise<{files:number;bytes:number;gzipBytes:number;largest:{path:string;bytes:number}[]}>{
 const sizes:{path:string;bytes:number;gzipBytes:number}[]=[];
 async function visit(path:string){for(const entry of await readdir(path,{withFileTypes:true})){const next=join(path,entry.name);if(entry.isDirectory())await visit(next);else if(/\.(js|css)$/.test(next)){const content=await readFile(next);sizes.push({path:next.slice(root.length+1),bytes:content.length,gzipBytes:gzipSync(content).length});}}}
 await visit(directory);return {files:sizes.length,bytes:sizes.reduce((n,f)=>n+f.bytes,0),gzipBytes:sizes.reduce((n,f)=>n+f.gzipBytes,0),largest:sizes.sort((a,b)=>b.bytes-a.bytes).slice(0,5).map(({path,bytes})=>({path,bytes}))};
}
async function observe(page:Page){await page.addInitScript(()=>{
 const metrics={lcp:0,cls:0,longTasks:0,longTaskMs:0};Object.assign(window,{__qaMetrics:metrics});
 for(const type of ['largest-contentful-paint','layout-shift','longtask']){
  try{new PerformanceObserver(list=>{for(const entry of list.getEntries()){
   if(type==='largest-contentful-paint')metrics.lcp=entry.startTime;
   else if(type==='layout-shift'){const item=entry as PerformanceEntry&{hadRecentInput:boolean;value:number};if(!item.hadRecentInput)metrics.cls+=item.value;}
   else{metrics.longTasks++;metrics.longTaskMs+=entry.duration;}
  }}).observe({type,buffered:true});}catch{/* Browser support is recorded separately. */}
 }
});}
async function snapshot(page:Page){return page.evaluate(()=>{
 const nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
 const resources=performance.getEntriesByType('resource') as PerformanceResourceTiming[];
 const unique=new Set(resources.map(r=>r.name));
 const memory=(performance as Performance&{memory?:{usedJSHeapSize:number}}).memory;
 return {ttfbMs:nav.responseStart-nav.requestStart,domContentLoadedMs:nav.domContentLoadedEventEnd,loadMs:nav.loadEventEnd,paint:performance.getEntriesByType('paint').map(e=>({name:e.name,ms:e.startTime})),...((window as Window&{__qaMetrics?:object}).__qaMetrics??{}),requests:resources.length,duplicateResourceEntries:resources.length-unique.size,transferBytes:resources.reduce((n,r)=>n+r.transferSize,0),decodedBytes:resources.reduce((n,r)=>n+r.decodedBodySize,0),jsHeapBytes:memory?.usedJSHeapSize??null,supportedEntryTypes:PerformanceObserver.supportedEntryTypes};
});}
const report:Record<string,unknown>={measuredAt:new Date().toISOString(),environment:{os:process.platform,node:process.version,network:'loopback production Next server and static production Expo web export; no CPU throttling; external browser requests blocked',concurrency:1,samplesPerRoute:9,warmDefinition:'one fresh context per platform: only its first route starts with an empty browser cache; later routes may reuse shared assets. Each first route sample is separate from eight subsequent full navigations. Readiness includes networkidle settling, not only rendering. This is browser-cache warmth, not database/server cold start',vitalsLimit:'Lab LCP/CLS observations only. No field Core Web Vitals or native OS memory/INP claims.'},routes:[],journeys:[],resilience:[]};
let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined;
try{
 await new Promise<void>(ok=>staticServer.listen(8181,'127.0.0.1',ok));
 let ready=false;for(let i=0;i<120;i++){if(child.exitCode!==null)throw Error(`Next exited: ${serverErrors}`);try{const r=await fetch('http://127.0.0.1:3100/explore?preview=synthetic');if(r.ok){ready=true;break;}}catch{/* Startup. */}await delay(250);}assert.ok(ready,'Production server ready');
 browser=await chromium.launch(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{});
 for(const platform of ['web','expo-static'] as const){
  if(selectedPlatform&&platform!==selectedPlatform)continue;
  const origin=platform==='web'?'http://127.0.0.1:3100':'http://127.0.0.1:8181';
  const context=await browser.newContext({viewport:platform==='web'?{width:1440,height:1000}:{width:390,height:844},isMobile:platform!=='web',hasTouch:platform!=='web'});
  let blocked=0;await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():(blocked++,route.abort('blockedbyclient')));
  const page=await context.newPage();await observe(page);
  const paths=platform==='web'?['/?preview=synthetic','/explore?preview=synthetic','/book/forma?preview=synthetic']:['/explore?preview=synthetic','/business/forma?preview=synthetic','/booking/forma/service?preview=synthetic'];
  for(const path of paths){
   const measurements=[];const durations=[];
   for(let i=0;i<9;i++){
    const started=performance.now();const response=await page.goto(origin+path,{waitUntil:'networkidle'});assert.equal(response?.status(),200,`Expected production route ${platform} ${path}`);
    const control=path.startsWith('/explore')?page.getByRole(platform==='web'?'searchbox':'textbox',{name:'Search',exact:true}):path.includes('/service')?page.getByRole('radio',{name:/Haircut/}):path.startsWith('/business')?page.getByRole('link',{name:'Choose a service',exact:true}):page.getByRole('main');
    await control.waitFor();durations.push(performance.now()-started);measurements.push(await snapshot(page));
   }
   (report.routes as unknown[]).push({platform,path,firstSampleBrowserCacheEmpty:paths.indexOf(path)===0,firstSample:measurements[0],firstReadyMs:durations[0],warmReadyMs:stats(durations.slice(1)),warmMeasurements:measurements.slice(1),blockedExternalRequests:blocked});
  }
  await page.goto(origin+'/explore?preview=synthetic');
  const start=performance.now();const businessLink=page.getByRole('link',{name:platform==='web'?'Forma Studio':'View business: Forma Studio',exact:true});
  await businessLink.waitFor();await businessLink.click();await page.getByRole('heading',{name:'Forma Studio',exact:true}).first().waitFor();(report.journeys as unknown[]).push({platform,journey:'discovery to business profile',navigationMs:performance.now()-start});
  // Real browser offline behavior on a hydrated production document: filter
  // the explicitly synthetic local inventory, then recover with a full reload.
  await page.goto(origin+'/explore?preview=synthetic',{waitUntil:'networkidle'});await context.setOffline(true);
  const search=page.getByRole(platform==='web'?'searchbox':'textbox',{name:'Search',exact:true});await search.fill('colour');
  await page.getByRole('link',{name:platform==='web'?'Forma Studio':'View business: Forma Studio',exact:true}).waitFor();
  assert.equal(await (platform==='web'?page.locator('.provider-card'):page.getByRole('link',{name:/^View business:/})).count(),1);
  await context.setOffline(false);await page.reload({waitUntil:'networkidle'});
  (report.resilience as unknown[]).push({platform,scenario:'offline synthetic filtering then online reload',passed:true,limitation:'local synthetic inventory, not hosted booking success while offline'});
  const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:100000});
  const slowStarted=performance.now();await page.goto(origin+'/explore?preview=synthetic',{waitUntil:'networkidle'});await search.waitFor();
  (report.resilience as unknown[]).push({platform,scenario:'production explore at150ms RTT/200000Bps down/100000Bps up',readyMs:performance.now()-slowStarted,metrics:await snapshot(page)});
  await context.close();
 }
 report.bundles={web:await bundleSizes(join(root,'apps/web/.next/static')),expo:await bundleSizes(mobileRoot)};
 report.nativeJavaScriptExports=Object.fromEntries(await Promise.all(['android','ios'].map(async platform=>{
  const directory=join(mobileRoot,'_expo/static/js',platform),files=[];
  for(const name of await readdir(directory))if(/\.(hbc|js)$/.test(name))files.push({name,bytes:(await stat(join(directory,name))).size});
  return [platform,{files,bytes:files.reduce((sum,file)=>sum+file.bytes,0),limitation:'Static JavaScript/Hermes export only; not APK/IPA size or native execution.'}];
 })));
 await mkdir(resolve(root,'.tools'),{recursive:true});await writeFile(output,JSON.stringify(report,null,2)+'\n');
 const routes=(report.routes as unknown[]).length;
 console.log(`Production lab report: ${output}; ${routes} routes,${routes*9} navigations; retained offline and throttled-load evidence for each selected platform.`);
}finally{await browser?.close();await new Promise<void>(ok=>staticServer.close(()=>ok()));child.kill();}
