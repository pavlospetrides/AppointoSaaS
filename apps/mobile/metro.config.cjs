/* global __dirname */
const {getDefaultConfig}=require('expo/metro-config');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const config=getDefaultConfig(__dirname);
const enhance=config.server.enhanceMiddleware;
config.server.enhanceMiddleware=(middleware,server)=>{
 const next=enhance?enhance(middleware,server):middleware;
 return (req,res,done)=>{
  if(req.url!=='/__media-origin')return next(req,res,done);
  res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
  try{
   const state=JSON.parse(readFileSync(resolve(__dirname,'../../.tools/iphone-media-origin.json'),'utf8'));
   if(req.method!=='GET'||state.ready!==true||state.stopped||state.validUntil<=Date.now()||state.project!=='pdraombytacqqseueuvf')throw Error('UNAVAILABLE');
   // Public development metadata only. Never return credentials, PIDs or filesystem paths.
   res.end(JSON.stringify({origin:state.origin,ready:true,project:state.project,validUntil:state.validUntil}));
  }catch{res.statusCode=503;res.end(JSON.stringify({ready:false}));}
 };
};
module.exports=config;
