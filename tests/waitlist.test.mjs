import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeWaitlistEmail,validWaitlistEndpoint,joinWaitlist} from '../src/lib/waitlist.mjs'

const endpoint='https://abcdefghijklmnopqrst.supabase.co/functions/v1/devatlas-waitlist'
test('normalizes addresses and rejects malformed and multiline values',()=>{
 assert.equal(normalizeWaitlistEmail('  test+atlas@Example.COM '),'test+atlas@example.com')
 for(const bad of ['not-an-email','a@b', 'x@x..com', 'a@b.com\ncc@c.com', 'x..z@example.com','x@-bad.com','x@@example.com'])assert.equal(normalizeWaitlistEmail(bad),null)
})
test('only a fixed HTTPS waitlist endpoint is accepted',()=>{
 assert.equal(validWaitlistEndpoint(endpoint),true)
 for(const bad of [null,endpoint+'?x=y','http://abcdefghijklmnopqrst.supabase.co/functions/v1/devatlas-waitlist','https://example.com/functions/v1/devatlas-waitlist'])assert.equal(validWaitlistEndpoint(bad),false)
})
test('only explicit consent and a valid configured endpoint make a network request',async()=>{
 let requests=0
 for(const changes of [{consent:false},{email:'bad'},{endpoint:null},{honey:'spam'}]){
  await assert.rejects(joinWaitlist({endpoint,publicKey:'eyJ-public-anon-test',email:'test@example.com',consent:true,fetchImpl:async()=>{requests++},...changes}))
 }
 assert.equal(requests,0)
})
test('registration sends only email and consent and waits for real server confirmation',async()=>{
 const result=await joinWaitlist({endpoint,publicKey:'eyJ-public-anon-test',email:'test@example.com',consent:true,fetchImpl:async(url,options)=>{
  assert.equal(url,endpoint);assert.equal(options.method,'POST');assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit')
  assert.deepEqual(JSON.parse(options.body),{email:'test@example.com',consent:true,website:''})
  return Response.json({accepted:true})
 }})
 assert.equal(result,true)
 await assert.rejects(joinWaitlist({endpoint,publicKey:'eyJ-public-anon-test',email:'test@example.com',consent:true,fetchImpl:async()=>Response.json({accepted:false})}),/Unable to register/)
})
