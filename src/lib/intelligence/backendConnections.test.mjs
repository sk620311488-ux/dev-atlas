import test from 'node:test'
import assert from 'node:assert/strict'
import { createBackendConnectionDescriptor, evaluateBackendConnection, listBackendProviders, readBackendMetadata } from './backendConnections.mjs'

test('backend provider access is optional, read-only, and account-free',()=>{
 const descriptor=createBackendConnectionDescriptor({provider:'supabase',projectRef:'abcdefghijklmnopqrst'})
 assert.equal(descriptor.enabled,false)
 assert.equal(descriptor.readOnly,true)
 assert.equal(descriptor.requiresDevAtlasAccount,false)
 assert.equal(descriptor.storesCredentials,false)
 assert.deepEqual(evaluateBackendConnection(descriptor).actions,['enable-backend-connection','explicit-consent','provide-provider-credential'])
})
test('enabled backend access requires consent and a provider credential',()=>{
 const descriptor=createBackendConnectionDescriptor({provider:'firebase',projectRef:'demo-project',enabled:true})
 assert.equal(evaluateBackendConnection(descriptor,{explicitConsent:true,credentialAvailable:true}).allowed,true)
 assert.equal(evaluateBackendConnection(descriptor,{explicitConsent:false,credentialAvailable:true}).allowed,false)
})
test('unsupported providers and missing project references are rejected',()=>{
 assert.throws(()=>createBackendConnectionDescriptor({provider:'unknown',projectRef:'x'}),/Unsupported/)
 assert.throws(()=>createBackendConnectionDescriptor({provider:'supabase',projectRef:' '}),/project reference/)
 assert.deepEqual(listBackendProviders().map(x=>x.id),['supabase','firebase'])
})


test('consent cannot be bypassed with truthy values or unsafe project references',async()=>{
 const descriptor=createBackendConnectionDescriptor({provider:'firebase',projectRef:'demo-project',enabled:true})
 let called=false
 const fetchImpl=async()=>{called=true;throw Error('unexpected request')}
 await assert.rejects(readBackendMetadata(descriptor,{explicitConsent:false,token:'test-token',fetchImpl}),/not enabled/)
 await assert.rejects(readBackendMetadata(descriptor,{explicitConsent:'yes',token:'test-token',fetchImpl}),/booleans/)
 assert.equal(called,false)
 assert.throws(()=>createBackendConnectionDescriptor({provider:'firebase',projectRef:'../secrets'}),/project reference/)
})
test('Supabase adapter requests only OpenAPI metadata and sanitizes the response',async()=>{
 const descriptor=createBackendConnectionDescriptor({provider:'supabase',projectRef:'abcdefghijklmnopqrst',enabled:true})
 const output=await readBackendMetadata(descriptor,{explicitConsent:true,token:'example-token',fetchImpl:async (url,options)=>{
  assert.equal(url,'https://api.supabase.com/v1/projects/abcdefghijklmnopqrst/database/openapi')
  assert.equal(options.method,'GET')
  assert.equal(options.redirect,'error')
  assert.equal(options.headers.Authorization,'Bearer example-token')
  return new Response(JSON.stringify({definitions:{users:{properties:{id:{type:'integer',default:'private-value'}}}},secret:'example-token'}))
 }})
 assert.deepEqual(output.metadata.objects,[{name:'users',columns:['id']}])
 assert.equal(output.status,'runtime-observed')
 assert.doesNotMatch(JSON.stringify(output),/private-value|example-token/)
})
test('Firebase adapter filters annotations and rejects identity mismatches',async()=>{
 const descriptor=createBackendConnectionDescriptor({provider:'firebase',projectRef:'demo-project',enabled:true})
 const options={explicitConsent:true,token:'example-token'}
 const result=await readBackendMetadata(descriptor,{...options,fetchImpl:async(url,request)=>{
  assert.equal(url,'https://firebase.googleapis.com/v1beta1/projects/demo-project')
  assert.equal(request.method,'GET')
  return new Response(JSON.stringify({projectId:'demo-project',state:'ACTIVE',annotations:{private:'secret'}}))
 }})
 assert.deepEqual(result.metadata,{projectId:'demo-project',state:'ACTIVE'})
 await assert.rejects(readBackendMetadata(descriptor,{...options,fetchImpl:async()=>new Response(JSON.stringify({projectId:'other-project'}))}),/unsupported metadata/)
})
test('provider errors and oversized responses do not disclose credentials',async()=>{
 const descriptor=createBackendConnectionDescriptor({provider:'firebase',projectRef:'demo-project',enabled:true})
 const options={explicitConsent:true,token:'example-token'}
 await assert.rejects(readBackendMetadata(descriptor,{...options,fetchImpl:async()=>{throw Error('example-token')}}),error=>!error.message.includes('example-token'))
 await assert.rejects(readBackendMetadata(descriptor,{...options,fetchImpl:async()=>new Response('x'.repeat(2*1024*1024+1))}),/exceeded its limits/)
})
