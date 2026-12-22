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
 assert.equal(link.status,'inferred')
 assert.equal(link.evidence.path,'web/client.ts')
 assert.equal(link.evidence.lineStart,1)
})
test('keeps dynamic and unmatched API calls unresolved',()=>{
 const result=analyzeFullStackArchitecture([
  {path:'web/client.ts',content:"fetch(API_URL)\nfetch('/api/missing')"},
  {path:'api/routes.ts',content:"app.get('/api/users', getUsers)"},
 ])
 assert.equal(result.edges.filter(x=>x.type==='client-requests-route').length,0)
 assert.equal(result.unresolved.filter(x=>x.kind.startsWith('api-')).length,2)
 assert.ok(result.unresolved.some(x=>x.kind==='route-handler'))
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


test('traces an explicit cross-file client → route → handler → service → SQL table path',()=>{
 const result=analyzeFullStackArchitecture([
  {path:'web/client.ts',content:"axios.post('/api/users', {})"},
  {path:'api/routes.ts',content:"import { handle } from './handler'\napp.post('/api/users', handle)"},
  {path:'api/handler.ts',content:"import { loadUsers as load } from './service'\nexport function handle(req,res){ return load() }"},
  {path:'api/service.ts',content:"export function loadUsers(){ return supabase.from('users').select('*') }"},
  {path:'db/schema.sql',content:"-- comment\nCREATE TABLE users (id integer);"},
 ])
 assert.deepEqual(result.edges.map(x=>x.type).sort(),['calls-service','client-requests-route','references-data','route-handles'])
 assert.equal(result.unresolved.length,0)
 const handler=result.nodes.find(x=>x.type==='backend-handler')
 assert.equal(handler.evidence.path,'api/handler.ts')
 assert.equal(handler.evidence.lineStart,2)
 assert.equal(result.edges.find(x=>x.type==='references-data').evidence.path,'api/service.ts')
 assert.ok(result.edges.every(x=>x.status==='inferred'))
})
test('ignores comments, quoted snippets, generated directories and JavaScript SQL text',()=>{
 const result=analyzeFullStackArchitecture([
  {path:'src/main.js',content:String.raw`// app.get('/false', fake)
  /* fetch('/false') */
  const example="app.get('/false', fake)";
  const sql="CREATE TABLE bogus (id int)";
  const re=/fetch\('\/bogus'\)/;
  fetch('/live'); fetch('/live', {method:'POST'});`},
  {path:'dist/out.js',content:"app.get('/live', fake)"},
  {path:'api/main.js',content:"app.get('/live', handle); function handle(req,res) {}"},
  {path:'db/schema.sql',content:"-- CREATE TABLE hidden (id int);\nCREATE TABLE actual (id int);"},
 ])
 assert.equal(result.summary.routes,1)
 assert.equal(result.summary.databaseObjects,1)
 assert.equal(result.nodes.filter(x=>x.type==='api-client-call').length,2)
 assert.equal(result.edges.filter(x=>x.type==='client-requests-route').length,1)
 assert.equal(result.summary.skippedFiles,1)
})
test('does not fabricate handler or table targets and preserves duplicate route nodes',()=>{
 const result=analyzeFullStackArchitecture([
  {path:'api/a.js',content:"app.get('/x', absent); app.get('/x', handle); function handle(){return db.from('missing')}"},
  {path:'web/a.js',content:"fetch('/x'); fetch(API_URL); fetch('/x' + suffix);"},
 ])
 assert.equal(result.summary.routes,2)
 assert.equal(result.nodes.filter(x=>x.type==='backend-handler').length,1)
 assert.equal(result.edges.filter(x=>x.type==='client-requests-route'||x.type==='references-data').length,0)
 assert.ok(result.unresolved.some(x=>x.kind==='database-reference'))
 assert.ok(result.unresolved.some(x=>x.kind==='route-handler'))
})
test('bounded graph has unique ids and never returns dangling edges',()=>{
 const result=analyzeFullStackArchitecture([{path:'api/a.js',content:Array.from({length:12000},(_,i)=>"app.get('/r"+i+"', missing);").join('\n')}])
 assert.equal(result.summary.truncated,true)
 assert.ok(result.nodes.length<=10000)
 assert.ok(result.unresolved.length<=5000)
 const ids=new Set(result.nodes.map(n=>n.id))
 assert.equal(ids.size,result.nodes.length)
 assert.ok(result.edges.every(e=>ids.has(e.from)&&ids.has(e.to)))
})

test('does not index SQL inside PostgreSQL dollar-quoted bodies or match empty client paths',()=>{
 const result=analyzeFullStackArchitecture([
  {path:'db/schema.sql',content:"DO $$ BEGIN EXECUTE 'CREATE TABLE bogus (id int)'; END $$; CREATE TABLE \"public\".\"users\" (id int);"},
  {path:'api/a.js',content:"app.get('/', handle); function handle(){}"},
  {path:'web/a.js',content:"fetch(''); fetch('?token=secret'); fetch('//example.com')"},
 ])
 assert.equal(result.summary.databaseObjects,1)
 assert.equal(result.nodes.find(x=>x.type==='database-object').label,'public.users')
 assert.equal(result.edges.filter(x=>x.type==='client-requests-route').length,0)
 assert.doesNotMatch(JSON.stringify(result),/secret/)
})

test('fetch method overrides and spreads remain unresolved',()=>{
 const result=analyzeFullStackArchitecture([
  {path:'api/app.js',content:"app.get('/users', read); app.post('/users', write); function read(){} function write(){}"},
  {path:'web/app.js',content:"fetch('/users', {method:'GET', ...options}); fetch('/users', {method:'GET', method:'POST'}); fetch('/users', {method:'POST',});"},
 ])
 const edges=result.edges.filter(e=>e.type==='client-requests-route')
 assert.equal(edges.length,1)
 assert.equal(result.nodes.find(n=>n.id===edges[0].to).label,'POST /users')
 assert.equal(result.unresolved.filter(u=>u.kind==='api-call').length,2)
})
