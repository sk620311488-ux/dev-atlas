import test from 'node:test'
import assert from 'node:assert/strict'
import {analyzeFullStackArchitecture} from './fullStackArchitecture.mjs'
import {createArchitectureQueries} from './architectureQueries.mjs'
const fixture=[
 {path:'web/client.js',content:"fetch('/users'); fetch('/missing'); fetch(dynamicPath)"},
 {path:'server/routes.js',content:"import { load } from './service.js'; app.get('/users', handle); function handle(){return load()}"},
 {path:'server/service.js',content:"export function load(){return db.from('users')}"},
 {path:'lib/client.dart',content:"final result = supabase.functions.invoke('get-users');"},
 {path:'supabase/functions/get-users/index.ts',content:"Deno.serve(async (req) => { return supabase.from('users'); });"},
 {path:'schema.sql',content:'CREATE TABLE public.users(id integer);'},
]
function setup(files=fixture,options={}){const graph=analyzeFullStackArchitecture(files);return {graph,q:createArchitectureQueries(graph,options)}}
test('cross-file frontend flow resolves explicit route, service and SQL candidate with line evidence',()=>{
 const {q}=setup(),r=q.traceFrontendToDatabase({filePath:'web/client.js'})
 assert.equal(r.schemaVersion,1);assert.equal(r.data.paths.length,1)
 assert.deepEqual(r.data.paths[0].nodes.map(n=>n.type),['api-client-call','backend-route','backend-handler','backend-service','database-object'])
 assert.equal(r.data.paths[0].status,'inferred');assert.ok(r.evidence.every(e=>e.lineStart>0))
 assert.ok(r.data.unresolved.length>=1)
 const result=q.explainDataFlow({nodeId:r.data.paths[0].start,targetNodeId:r.data.paths[0].end})
 assert.equal(result.data.paths.length,1)
 const bounded=q.traceFrontendToDatabase({filePath:'web/client.js',maxDepth:1})
 assert.equal(bounded.data.paths.length,0);assert.equal(bounded.data.truncated,true)
})
test('maps HTTP and Dart literal Edge Function calls, SQL impact and cross-layer context',()=>{
 const {q}=setup()
 const map=q.getApiBackendMapping({filePath:'web/client.js'}).data
 assert.equal(map.mappings.length,2);assert.equal(map.mappings[0].routes[0].handlers.length,1);assert.equal(map.mappings[1].status,'unresolved')
 const r=q.traceFrontendToDatabase({filePath:'lib/client.dart'}).data
 assert.equal(r.paths.length,1);assert.ok(r.paths[0].nodes.some(n=>n.type==='edge-function'))
 const edge=q.getEdgeFunctionContext({functionName:'get-users'}).data
 assert.equal(edge.matchCount,1);assert.ok(edge.upstream.nodes.some(n=>n.type==='edge-function-call'));assert.ok(edge.downstream.nodes.some(n=>n.type==='database-object'))
 const sql=q.analyzeSqlImpact({tableName:'public.users'}).data
 assert.equal(sql.matchCount,1);assert.ok(sql.upstream.nodes.some(n=>n.type==='api-client-call'))
 const impact=q.getCrossLayerImpact({nodeId:sql.matchedNodes[0].id}).data
 assert.ok(impact.upstream.nodes.some(n=>n.type==='edge-function-call'))
})
test('does not combine ambiguous SQL declarations, dynamic names, or invalid selectors',()=>{
 const {q}=setup([...fixture,{path:'another.sql',content:'CREATE TABLE private.users(id integer);'},{path:'dynamic.ts',content:'supabase.functions.invoke(name); supabase.from(table);'}],{partial:true})
 assert.equal(q.analyzeSqlImpact({tableName:'users'}).data.ambiguous,true)
 assert.equal(q.traceFrontendToDatabase({filePath:'web/client.js'}).data.paths.length,0)
 const unresolved=q.traceFrontendToDatabase({filePath:'dynamic.ts'}).data
 assert.equal(unresolved.paths.length,0);assert.ok(unresolved.unresolved.length>=2);assert.equal(unresolved.sourcePartial,true)
 assert.throws(()=>q.getCrossLayerImpact({filePath:'../secret'}),/repository-relative/)
 assert.throws(()=>q.getCrossLayerImpact({}),/exactly one/)
 assert.throws(()=>q.traceFrontendToDatabase({filePath:'web/client.js',limit:31}),/limit/i)
})
