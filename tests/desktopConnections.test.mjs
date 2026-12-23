import test from 'node:test'
import assert from 'node:assert/strict'
import {createConnectionService} from '../electron/connectionService.mjs'

const tick=()=>new Promise(resolve=>setImmediate(resolve))
const installation={id:7,account:'fixture',selection:'selected'}
const repo={name:'fixture/private-repo',branch:'main',private:true}
test('desktop device flow only exposes one-time code and account/repository metadata',async()=>{
 let allow,closed=0,opened=[]
 const session={credential:'never-expose-this',disconnect(){closed++}}
 const service=createConnectionService({
  authorize:async ({explicitConsent,onCode})=>{
   assert.equal(explicitConsent,true)
   await onCode({verificationUrl:'https://github.com/login/device',userCode:'TEST-CODE',expiresIn:600})
   return new Promise(resolve=>{allow=()=>resolve(session)})
  },
  discover:async s=>{assert.equal(s,session);return {account:'fixture',installations:[installation],truncated:false}},
  list:async(s,id)=>{assert.equal(s,session);assert.equal(id,7);return {repositories:[repo],truncated:false}},
  importGraph:async(s,options)=>{
   assert.equal(s,session);assert.equal(options.installationId,7)
   assert.equal(await options.confirmImport({repository:repo.name}),true)
   return {kind:'authorized-github-graph',repository:repo.name}
  },
  openVerification:async url=>opened.push(url),
 })
 assert.throws(()=>service.start({clientId:'Iv1-test',consent:false}),/consent/)
 service.start({clientId:'Iv1-test',consent:true});await tick()
 assert.equal(service.status().phase,'waiting')
 assert.equal(service.status().code.userCode,'TEST-CODE')
 assert.doesNotMatch(JSON.stringify(service.status()),/never-expose/)
 await service.open();assert.deepEqual(opened,['https://github.com/login/device'])
 allow();await tick()
 assert.equal(service.status().phase,'connected')
 await assert.rejects(()=>service.repositories({installationId:9}),/listed/)
 await service.repositories({installationId:7})
 await assert.rejects(()=>service.graph({repository:'other/repo',branch:'main',consent:true}),/listed/)
 await assert.rejects(()=>service.graph({repository:repo.name,branch:'main',consent:false}),/confirm/)
 assert.equal((await service.graph({repository:repo.name,branch:'main',consent:true})).repository,repo.name)
 assert.equal(service.disconnect().phase,'idle');assert.equal(closed,1)
})
test('cancelled authorization cannot resurrect a late session',async()=>{
 let resolve,closed=0
 const svc=createConnectionService({authorize:()=>new Promise(r=>resolve=r),discover:async()=>{throw Error('must not discover')}})
 svc.start({clientId:'Iv1-test',consent:true});svc.disconnect()
 resolve({disconnect(){closed++}});await tick()
 assert.equal(svc.status().phase,'idle');assert.equal(closed,1)
})
test('backend authorization is one-shot, explicit, cancellable, and never retained in state',async()=>{
 let abortSignal,complete
 const svc=createConnectionService({readMetadata:async(descriptor,{token,explicitConsent,signal})=>{
  assert.equal(token,'fake-readonly-token');assert.equal(explicitConsent,true);assert.equal(descriptor.readOnly,true)
  abortSignal=signal
  return new Promise(resolve=>complete=()=>resolve({kind:'backend-metadata',metadata:{objects:[]}}))
 }})
 const input={provider:'supabase',projectRef:'abcdefghijklmnopqrst',token:'fake-readonly-token'}
 await assert.rejects(()=>svc.backend({...input,consent:false}),/consent/)
 const pending=svc.backend({...input,consent:true})
 await assert.rejects(()=>svc.backend({...input,consent:true}),/already/)
 assert.doesNotMatch(JSON.stringify(svc.status()),/fake-readonly-token/)
 svc.cancelBackend();assert.equal(abortSignal.aborted,true)
 complete();await assert.rejects(()=>pending,/closed/)
 const next=svc.backend({...input,consent:true});complete()
 assert.equal((await next).kind,'backend-metadata')
})
