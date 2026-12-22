import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeFullStackArchitecture } from './fullStackArchitecture.mjs'

test('links a literal frontend API request to one Express backend route with evidence',()=>{
 const result=analyzeFullStackArchitecture([
  {path:'web/client.ts',content:"export async function load(){ return fetch('/api/users') }"},
  {path:'api/routes.ts',content:"app.get('/api/users', getUsers)\nfunction getUsers(req,res){ res.json([]) }"},
 ])
 assert.equal(result.summary.routes,1)
 const link=result.edges.find(x=>x.type==='client-requests-route')
 assert.ok(link)
 assert.equal(link.status,'verified')
 assert.equal(link.evidence.path,'web/client.ts')
 assert.equal(link.evidence.lineStart,1)
})
test('keeps dynamic and unmatched API calls unresolved',()=>{
 const result=analyzeFullStackArchitecture([
  {path:'web/client.ts',content:"fetch(API_URL)\nfetch('/api/missing')"},
  {path:'api/routes.ts',content:"app.get('/api/users', getUsers)"},
 ])
 assert.equal(result.edges.filter(x=>x.type==='client-requests-route').length,0)
 assert.equal(result.unresolved.length,2)
})
test('does not claim ambiguous route matches as verified',()=>{
 const result=analyzeFullStackArchitecture([
  {path:'web/client.ts',content:"fetch('/api/users')"},
  {path:'api/a.ts',content:"app.get('/api/users', getUsersA)"},
  {path:'api/b.ts',content:"app.get('/api/users', getUsersB)"},
 ])
 assert.equal(result.edges.filter(x=>x.type==='client-requests-route').length,0)
 assert.ok(result.unresolved.some(x=>x.reason.includes('ambiguous')))
})
test('indexes explicit SQL table declarations but does not infer handler-to-table edges',()=>{
 const result=analyzeFullStackArchitecture([{path:'db/schema.sql',content:'CREATE TABLE users (id integer);'}])
 assert.equal(result.summary.databaseObjects,1)
 assert.equal(result.edges.length,0)
})
test('rejects unsafe repository paths and oversized file collections',()=>{
 const result=analyzeFullStackArchitecture([{path:'../outside.ts',content:"app.get('/x', handler)"}])
 assert.equal(result.summary.sourceFiles,0)
 assert.throws(()=>analyzeFullStackArchitecture(Array.from({length:5001},()=>({path:'a.ts',content:''}))),/file limit/)
})
