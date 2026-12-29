import {expect,it,vi} from 'vitest';
import {usableMediaState,probeMediaUpstream,probeMediaTransport,canRenewMediaTunnel} from './iphone-dev-support.ts';
const now=100000,state={origin:'https://test.app.lhr.life',pid:42,ready:true,validUntil:now+45000,project:'pdraombytacqqseueuvf',mediaOnly:true};
it('bounds DNS-only tunnel renewal and never retries permanent rejection',()=>{expect(canRenewMediaTunnel('DNS_PENDING',1)).toBe(true);expect(canRenewMediaTunnel('DNS_PENDING',3)).toBe(false);for(const code of ['401','403','HTTPS_CONNECT_FAILED'])expect(canRenewMediaTunnel(code,1)).toBe(false);});
it('requires a current verified origin owned by the expected launcher',()=>{expect(usableMediaState(state,42,now)?.origin).toBe(state.origin);expect(usableMediaState(state,43,now)).toBeNull();});
it.each([{stopped:true},{ready:false},{validUntil:now},{validUntil:now+70000},{origin:''},{origin:'https://user:password@test.invalid'},{project:'other'}])('rejects unusable state %j',change=>{expect(usableMediaState({...state,...change},42,now)).toBeNull();});
it('probes read-only upstream readiness and never submits a mutation',async()=>{
 const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({service:'business-media',version:1,ownerContract:2,ready:true,project:state.project}));
 expect(await probeMediaUpstream(fetcher)).toBe(true);
 expect(fetcher).toHaveBeenCalledExactlyOnceWith('http://127.0.0.1:3183/api/business-media',expect.objectContaining({method:'GET',redirect:'error'}));
});
it.each([{status:200,body:{ready:true}},{status:200,body:{service:'business-media',version:1,ownerContract:2,ready:true,project:'wrong'}}])('fails closed on wrong upstream readiness %j',async({status,body})=>{
 expect(await probeMediaUpstream(vi.fn<typeof fetch>().mockResolvedValue(Response.json(body,{status})))).toBe(false);
});
it('makes a permanent upstream rejection fatal without parsing a stalled body or retrying',async()=>{const json=vi.fn(()=>new Promise(()=>{})),fetcher=vi.fn<typeof fetch>().mockResolvedValue({status:403,json} as unknown as Response);await expect(probeMediaUpstream(fetcher)).rejects.toThrow('UPSTREAM_READINESS_FORBIDDEN');expect(json).not.toHaveBeenCalled();expect(fetcher).toHaveBeenCalledTimes(1);});
it('requires a maximum-size body to reach Next multipart validation before leasing a tunnel',async()=>{
 const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({error:'VALIDATION'},{status:400,headers:{'X-Media-Stage':'multipart'}}));
 expect(await probeMediaTransport('https://test.trycloudflare.com',fetcher)).toMatchObject({ready:true,bytes:5242880});
 const call=fetcher.mock.calls[0]!;expect(call[0]).toBe('https://test.trycloudflare.com/api/business-media');const form=call[1]!.body as FormData;
 expect(form.get('businessId')).toBe('readiness-invalid-business-id');expect((form.get('file') as File).size).toBe(5242880);expect(fetcher).toHaveBeenCalledTimes(1);
});
it.each([403,503])('does not retry or publish a rejected body probe %i',async status=>{const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({error:'FORBIDDEN'},{status}));expect((await probeMediaTransport('https://test.trycloudflare.com',fetcher)).ready).toBe(false);expect(fetcher).toHaveBeenCalledTimes(1);});
