import {safeNativeError,probeMediaFromDevice} from './features/media-device-diagnostics';
it('retains the native failure and removes URL, session and credential details',()=>{
 const message=safeNativeError('NSURLErrorDomain Code=-1003 host https://example.invalid/path?token=private Bearer secret eyJfixture.token.value file:///private/image.jpg sb_secret_private user@example.invalid');
 expect(message).toContain('NSURLErrorDomain Code=-1003');
 for(const secret of ['example.invalid','/private/image.jpg','secret eyJ','sb_secret_private','user@example.invalid'])expect(message).not.toContain(secret);
});
it('probes on native runtimes without AbortSignal.timeout and sends no credentials',async()=>{
 const originalFetch=global.fetch,originalTimeout=AbortSignal.timeout;
 global.fetch=jest.fn().mockResolvedValue({status:200,redirected:false});
 Object.defineProperty(AbortSignal,'timeout',{value:undefined,configurable:true});
 try{await probeMediaFromDevice('https://probe.app.lhr.life');expect(global.fetch).toHaveBeenCalledWith('https://probe.app.lhr.life/__acceptance',expect.objectContaining({credentials:'omit',signal:expect.anything()}));}
 finally{global.fetch=originalFetch;Object.defineProperty(AbortSignal,'timeout',{value:originalTimeout,configurable:true});}
});
