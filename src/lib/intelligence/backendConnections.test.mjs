import test from 'node:test'
import assert from 'node:assert/strict'
import { createBackendConnectionDescriptor, evaluateBackendConnection, listBackendProviders } from './backendConnections.mjs'

test('backend provider access is optional, read-only, and account-free',()=>{
 const descriptor=createBackendConnectionDescriptor({provider:'supabase',projectRef:'project-ref'})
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
