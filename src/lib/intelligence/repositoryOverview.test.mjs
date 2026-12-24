import test from 'node:test'
import assert from 'node:assert/strict'
import {buildRepositoryOverview,layoutRepositoryOverview} from './repositoryOverview.mjs'
const file=path=>({path,language:'TypeScript'})
const edge=(from,to,line=1)=>({from,to,line,status:'verified'})
const files=['src/ui/app.ts','src/ui/other.ts','src/data/client.ts','backend/handler.ts','tests/smoke.ts','README.md'].map(file)
const dependencies=[edge('src/ui/app.ts','src/data/client.ts'),edge('src/ui/app.ts','src/data/client.ts',2),edge('src/ui/other.ts','src/ui/app.ts'),edge('src/data/client.ts','backend/handler.ts'),edge('tests/smoke.ts','backend/handler.ts')]
const graph={files,dependencies}
const layers=new Map([['src/ui/app.ts','frontend'],['src/ui/other.ts','frontend'],['backend/handler.ts','backend']])
test('repository overview represents every imported file and counts every verified import, including internal and duplicate references',()=>{
 const result=buildRepositoryOverview(graph,layers)
 assert.equal(result.fileCount,6)
 assert.equal(result.nodes.reduce((sum,n)=>sum+n.fileCount,0),6)
 assert.equal(result.totalImports,dependencies.length)
 assert.equal(result.edges.reduce((sum,e)=>sum+e.count,0)+result.nodes.reduce((sum,n)=>sum+n.internalImports,0),dependencies.length)
 assert.deepEqual(result.edges.find(e=>e.from==='src/ui'&&e.to==='src/data'),{from:'src/ui',to:'src/data',count:2})
 assert.ok(result.nodes.some(n=>n.id==='(root)'))
 assert.equal(result.nodes.find(n=>n.id==='src/ui').layer,'frontend')
 assert.equal(result.nodes.find(n=>n.id==='backend').layer,'backend')
})
test('all-file view keeps isolated files and every verified import; drill-down keeps both inbound and outbound neighbours',()=>{
 const all=buildRepositoryOverview(graph,layers,'files')
 assert.deepEqual(new Set(all.nodes.map(n=>n.id)),new Set(files.map(f=>f.path)))
 assert.equal(all.totalImports,dependencies.length)
 assert.ok(all.edges.every(e=>all.nodes.some(n=>n.id===e.from)&&all.nodes.some(n=>n.id===e.to)))
 const focus=buildRepositoryOverview(graph,layers,'module','src/data')
 assert.deepEqual(new Set(focus.nodes.map(n=>n.id)),new Set(['src/data/client.ts','src/ui/app.ts','backend/handler.ts']))
 assert.equal(focus.totalImports,3)
})
test('complete 200-file snapshot fits responsive, non-overlapping deterministic layout; empty graph stays valid',()=>{
 const many={files:Array.from({length:200},(_,i)=>file('src/group'+i%10+'/file'+i+'.ts')),dependencies:[]}
 const nodes=buildRepositoryOverview(many,new Map(),'files').nodes
 assert.equal(nodes.length,200)
 for(const cols of [1,2,3,4]){
  const layout=layoutRepositoryOverview(nodes,cols)
  assert.equal(new Set(layout.items.map(n=>n.x+','+n.y)).size,200)
  assert.ok(layout.items.every(n=>n.x>=0&&n.y>=0&&n.x+layout.nodeWidth<=layout.width&&n.y+layout.nodeHeight<=layout.height))
 }
 assert.deepEqual(buildRepositoryOverview({files:[],dependencies:[]},new Map()).nodes,[])
})
