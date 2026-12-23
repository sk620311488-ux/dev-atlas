import {identifyHistoryRepository,runReadOnlyGit,parseChangedPaths} from './gitHistory.mjs'
import {isCommitId} from '../src/lib/intelligence/gitHistoryContract.mjs'
import {createAnalysisEnvelope} from '../src/lib/intelligence/contracts.mjs'
import {readTree,graphFor,PUSH_LIMITS} from './prePushAdvisory.mjs'

const valid=id=>isCommitId(id)&&!/^[0]+$/.test(id)
const limitValue=n=>{if(!Number.isInteger(n)||n<1||n>100)throw new Error('Limit must be 1–100.');return n}
const diffArgs=['diff-tree','--no-ext-diff','--no-textconv','--no-commit-id','--name-status','-z','-r','-M','-l200']
async function checkout(repositoryPath,enabled,ids){
 if(!enabled)throw new Error('Local Git history requires explicit process opt-in (DEVATLAS_GIT_HISTORY=1).')
 if(!ids.every(valid)||new Set(ids.map(id=>id.length)).size!==1)throw new Error('Provide nonzero, full local commit hashes.')
 const deadline=Date.now()+PUSH_LIMITS.scanMs
 const {root,repository}=await identifyHistoryRepository(repositoryPath,deadline)
 const run=args=>runReadOnlyGit(root,args,deadline)
 for(const id of ids)if((await run(['rev-parse','--verify',id+'^{commit}'])).trim()!==id)throw new Error('Commit not available locally.')
 return {run,repository,deadline}
}
export async function getCommitDiffSummary(repositoryPath,{commitId,limit=50,enabled=false}={}){
 limitValue(limit)
 const {run,repository}=await checkout(repositoryPath,enabled,[commitId])
 // Read actual commit headers, not rev-list's shallow-adjusted parent list.
 const headers=(await run(['cat-file','commit',commitId])).split('\n\n',1)[0]
 const parents=headers.split('\n').filter(l=>l.startsWith('parent ')).map(l=>l.slice(7))
 if(!parents.every(id=>valid(id)&&id.length===commitId.length))throw new Error('Invalid commit parent metadata.')
 let parsed={changes:[],changesIncomplete:true},available=true
 try{parsed=parseChangedPaths(await run([...diffArgs,...(parents.length?[parents[0],commitId]:['--root',commitId]),'--']))}catch{available=false}
 const counts={}
 for(const change of parsed.changes)counts[change.status]=(counts[change.status]??0)+1
 return createAnalysisEnvelope({kind:'commit-diff-summary',data:{repository,commitId,parents,comparison:parents.length?'first-parent':'root',status:available?'observed':'unavailable',changeCounts:counts,observedChangeCount:parsed.changes.length,changes:parsed.changes.slice(0,limit),truncated:!available||parsed.changesIncomplete||parsed.changes.length>limit},limitations:['Local Git metadata only; merge commits compare against the first parent. Excluded paths and caps can make counts incomplete. No patch bodies, remote requests or writes.']})
}
function multiset(items,key){
 const result=new Map()
 for(const item of items){const k=key(item),entry=result.get(k);if(entry)entry.count++;else result.set(k,{item,count:1})}
 return result
}
function delta(before,after,limit){
 const changes=[];let added=0,removed=0
 for(const [key,entry] of after){const n=entry.count-(before.get(key)?.count??0);if(n>0){added+=n;changes.push({change:'added',count:n,...entry.item})}}
 for(const [key,entry] of before){const n=entry.count-(after.get(key)?.count??0);if(n>0){removed+=n;changes.push({change:'removed',count:n,...entry.item})}}
 return {added,removed,changes:changes.slice(0,limit),truncated:changes.length>limit}
}
const nodeKey=n=>JSON.stringify([n.type,n.evidence.path,n.label])
function snapshot(tree){
 const built=graphFor(tree.source),graph=built.architecture,nodes=new Map(graph.nodes.map(n=>[n.id,n]))
 const ns=graph.nodes.map(n=>({type:n.type,path:n.evidence.path,label:n.label,status:n.evidence.status,evidence:n.evidence}))
 const edges=graph.edges.flatMap(e=>nodes.has(e.from)&&nodes.has(e.to)?[{type:e.type,from:nodeKey(nodes.get(e.from)),to:nodeKey(nodes.get(e.to)),status:e.status,evidence:e.evidence}]:[])
 for(const e of built.relationships.filter(e=>e.type==='file-import'))edges.push({type:e.type,from:e.from,to:e.to,status:e.status,evidence:{path:e.path,lineStart:e.line,lineEnd:e.line,status:e.status,method:'static-analysis'}})
 return {nodes:multiset(ns,n=>JSON.stringify([n.type,n.path,n.label,n.status])),edges:multiset(edges,e=>JSON.stringify([e.type,e.from,e.to,e.status,e.evidence.path])),coverage:{indexedFiles:tree.source.length,eligibleFiles:tree.eligible,unresolved:built.unresolved,partial:tree.incomplete||built.truncated||Boolean(graph.summary.skippedFiles)}}
}
export async function compareArchitectureSnapshots(repositoryPath,{oldCommit,newCommit,limit=50,enabled=false}={}){
 limitValue(limit)
 const {run,repository,deadline}=await checkout(repositoryPath,enabled,[oldCommit,newCommit])
 const old=snapshot(await readTree(run,oldCommit,deadline))
 const next=snapshot(await readTree(run,newCommit,deadline))
 const nodeChanges=delta(old.nodes,next.nodes,limit),relationshipChanges=delta(old.edges,next.edges,limit)
 const partial=old.coverage.partial||next.coverage.partial
 return createAnalysisEnvelope({kind:'architecture-snapshot-comparison',data:{repository,oldCommit,newCommit,oldCoverage:old.coverage,newCoverage:next.coverage,nodeChanges,relationshipChanges,partial,truncated:partial||nodeChanges.truncated||relationshipChanges.truncated,status:partial?'partial':'observed'},limitations:['Compares bounded local immutable commit trees; includes inferred cross-layer nodes and verified file imports. Keys exclude line offsets, so moving declarations does not itself create a change. Renames count as changed paths. Differences are observed static candidates, not proof of runtime behavior; partial results cannot establish definitive removals.'],evidence:[...nodeChanges.changes,...relationshipChanges.changes].map(c=>c.evidence).slice(0,100)})
}
