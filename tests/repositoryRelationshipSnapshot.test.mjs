import test from 'node:test'
import assert from 'node:assert/strict'
import {buildRepositoryIndex} from '../src/lib/repositoryIndex.mjs'
import {buildAdditionalDependencyGraph} from '../src/lib/languages/adapters.mjs'
import {buildDependencyGraphFromCache} from '../src/lib/dependencyGraph.mjs'
import {saveRelationshipSnapshot,loadRelationshipSnapshot,clearRelationshipSnapshot,REPOSITORY_RELATIONSHIP_KEY} from '../src/lib/repositoryRelationshipSnapshot.mjs'

test('multilingual verified relationships survive reload and cannot be applied to a different index generation',()=>{
 const files=[{path:'client.js',language:'javascript',content:"import './server.js'"},{path:'server.js',language:'javascript',content:'export const x=1'}]
 const index=buildRepositoryIndex(files.map(f=>({name:f.path,size:f.content.length})),'2026-12-23T00:00:00Z')
 const base=buildDependencyGraphFromCache(null),additional=buildAdditionalDependencyGraph(files)
 const graph={...base,...additional,schemaVersion:1,summary:{...base.summary,filesAnalysed:2,verifiedEdges:additional.edges.length,unresolvedImports:additional.unresolved.length}}
 const values=new Map(),storage={setItem:(key,val)=>values.set(key,val),getItem:key=>values.get(key),removeItem:key=>values.delete(key)}
 assert.equal(graph.edges.length,1)
 assert.equal(saveRelationshipSnapshot(index,graph,storage),true)
 assert.deepEqual(loadRelationshipSnapshot(index,storage),graph)
 assert.equal(loadRelationshipSnapshot({...index,indexedAt:'2026-12-23T00:00:01Z'},storage),null)
 const corrupt=JSON.parse(values.get(REPOSITORY_RELATIONSHIP_KEY));corrupt.graph.edges[0].to='outside.js';values.set(REPOSITORY_RELATIONSHIP_KEY,JSON.stringify(corrupt))
 assert.equal(loadRelationshipSnapshot(index,storage),null)
 assert.equal(clearRelationshipSnapshot(storage),true)
})
