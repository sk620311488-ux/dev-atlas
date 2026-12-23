import { identifyHistoryRepository, parseChangedPaths, runReadOnlyGit } from './gitHistory.mjs'
import { isCommitId, isExcludedHistoryPath } from '../src/lib/intelligence/gitHistoryContract.mjs'
import { isAuthorizedSourcePath } from '../src/lib/intelligence/authorizedGithubContract.mjs'
import { languageForPath, buildAdditionalDependencyGraph } from '../src/lib/languages/adapters.mjs'
import { buildDependencyGraph } from '../src/lib/dependencyGraph.mjs'
import { analyzeFullStackArchitecture } from '../src/lib/intelligence/fullStackArchitecture.mjs'

import { PUSH_LIMITS } from '../src/lib/intelligence/prePushContract.mjs'
export { PUSH_LIMITS }
const zero=id=>/^0+$/.test(id)
const language=p=>languageForPath(p)??(/\.sql$/i.test(p)?'sql':/^(?:pubspec\.yaml|go\.mod)$/.test(p.split('/').at(-1))?'config':null)
const diffArgs=['diff-tree','--no-ext-diff','--no-textconv','--no-commit-id','--name-status','-z','-r','-M','-l200']
const safePath=p=>!isExcludedHistoryPath(p)&&isAuthorizedSourcePath(p)&&!p.includes('\uFFFD')
const validIds=(a,b)=>isCommitId(a)&&isCommitId(b)&&a.length===b.length&&!(zero(a)&&zero(b))
async function assertCommit(run,id){
 if((await run(['rev-parse','--verify',id+'^{commit}'])).trim()!==id)throw new Error('Commit object is unavailable locally.')
}
function parseIds(raw,length){
 const list=raw.trim().split('\n').filter(Boolean)
 if(!list.every(id=>isCommitId(id)&&id.length===length&&!zero(id)))throw new Error('Invalid local commit list.')
 return list
}
export async function readTree(run,commit,deadline){
 const raw=await run(['ls-tree','-r','-z','-l',commit])
 const source=[];let incomplete=false,bytes=0,eligible=0
 for(const row of raw.split('\0').filter(Boolean)){
  const tab=row.indexOf('\t')
  const meta=row.slice(0,tab).trim().split(/\s+/),p=row.slice(tab+1)
  if(tab<0||meta.length!==4){incomplete=true;continue}
  const [mode,type,oid,sizeText]=meta
  if(!safePath(p)||!language(p))continue
  if(type!=='blob'||!['100644','100755'].includes(mode)){incomplete=true;continue}
  eligible++
  const size=Number(sizeText)
  if(eligible>PUSH_LIMITS.filesPerTree||!isCommitId(oid)||!Number.isSafeInteger(size)||size<0||size>PUSH_LIMITS.fileBytes||bytes+size>PUSH_LIMITS.sourceBytesPerTree||Date.now()>=deadline){incomplete=true;continue}
  try{
   const content=await run(['cat-file','blob',oid])
   if(content.includes('\0')||content.includes('\uFFFD')||Buffer.byteLength(content)!==size){incomplete=true;continue}
   source.push({path:p,language:language(p),content});bytes+=size
  }catch{incomplete=true}
 }
 return {source,incomplete,eligible}
}
export function graphFor(source){
 const manifest=source.find(f=>f.path==='pubspec.yaml')
 const packageName=manifest?.content.match(/^name:\s*([A-Za-z0-9_]+)/m)?.[1]??''
 const goModules=source.filter(f=>f.path.split('/').at(-1)==='go.mod').flatMap(f=>{const module=f.content.match(/^module\s+([^\s]+)/m)?.[1];return module?[{module,directory:f.path.split('/').slice(0,-1).join('/')}]:[]})
 const files=source.filter(f=>f.language!=='config')
 const primary=buildDependencyGraph(files.filter(f=>['dart','python'].includes(f.language)),{packageName})
 const additional=buildAdditionalDependencyGraph(files,goModules)
 const stack=analyzeFullStackArchitecture(files)
 const nodes=new Map(stack.nodes.map(n=>[n.id,n]))
 // Project each supported relationship to paths. Traversal intentionally reports potential file context, not symbol-level proof.
 const relationships=[
  ...[...primary.edges,...additional.edges].filter(e=>e.status==='verified').map(e=>({from:e.from,to:e.to,type:'file-import',status:'verified',path:e.evidence.path,line:e.line,fromType:'file',toType:'file'})),
  ...stack.edges.flatMap(e=>{
   const a=nodes.get(e.from),b=nodes.get(e.to)
   return a&&b?[{from:a.evidence.path,to:b.evidence.path,type:e.type,status:e.status,path:e.evidence.path,line:e.evidence.lineStart,fromType:a.type,toType:b.type}]:[]
  })
 ]
 return {architecture:stack,files:new Set(files.map(f=>f.path)),nodes:stack.nodes.map(n=>({type:n.type,path:n.evidence.path,line:n.evidence.lineStart,status:n.evidence.status})),relationships,unresolved:{architecture:stack.unresolved.length,imports:primary.unresolved.length+additional.unresolved.length},truncated:stack.summary.truncated}
}
function impact(graph,seeds){
 const matched=seeds.filter(p=>graph.files.has(p)),seedSet=new Set(matched)
 function traverse(direction){
  const index=new Map(),key=direction==='upstream'?'to':'from',next=direction==='upstream'?'from':'to'
  for(const edge of graph.relationships){
   if(!index.has(edge[key]))index.set(edge[key],[])
   index.get(edge[key]).push(edge)
  }
  const seen=new Set(matched),queue=matched.map(path=>({path,depth:0})),relationships=[],keys=new Set()
  let truncated=false
  for(let i=0;i<queue.length;i++){
   const item=queue[i]
   for(const e of index.get(item.path)??[]){
    const signature=JSON.stringify(e)
    if(keys.has(signature))continue
    if(item.depth>=PUSH_LIMITS.depth||relationships.length>=PUSH_LIMITS.relationshipsPerDirection){truncated=true;continue}
    keys.add(signature);relationships.push({...e,depth:item.depth+1,direction})
    if(!seen.has(e[next])){seen.add(e[next]);queue.push({path:e[next],depth:item.depth+1})}
   }
  }
  return {paths:[...seen].filter(p=>!seedSet.has(p)),relationships,truncated}
 }
 const up=traverse('upstream'),down=traverse('downstream')
 const relevant=new Set([...matched,...up.paths,...down.paths])
 const nodes=graph.nodes.filter(n=>relevant.has(n.path))
 return {indexedFiles:graph.files.size,matchedChangedPaths:matched,affectedPaths:up.paths,downstreamContextPaths:down.paths,relationships:[...up.relationships,...down.relationships],nodes:nodes.slice(0,PUSH_LIMITS.nodes),unresolved:graph.unresolved,truncated:up.truncated||down.truncated||graph.truncated||nodes.length>PUSH_LIMITS.nodes}
}
export async function analyzePushRisk(repositoryPath,{oldCommit,newCommit,explicitConsent=false}={}){
 const report={schemaVersion:1,kind:'pre-push-advisory',advisory:true,blocking:false,status:'unavailable',oldCommit:null,newCommit:null,refChange:'unknown',outgoingCommits:[],endpointChanges:[],changedPaths:[],graphs:[],unmappedChangedPaths:[],reasons:[],limits:PUSH_LIMITS}
 if(explicitConsent!==true){report.reasons.push('Explicit opt-in is required.');return report}
 if(!validIds(oldCommit,newCommit)){report.reasons.push('Supply full lowercase commit hashes of the same object format; exactly one may be all zeroes.');return report}
 report.oldCommit=oldCommit;report.newCommit=newCommit
 const deadline=Date.now()+PUSH_LIMITS.scanMs
 try{
  const {root}=await identifyHistoryRepository(repositoryPath,deadline)
  const run=args=>runReadOnlyGit(root,args,deadline)
  const format=(await run(['rev-parse','--show-object-format'])).trim()
  if(oldCommit.length!==(format==='sha1'?40:format==='sha256'?64:0))throw new Error('Object format mismatch.')
  if(zero(newCommit)){
   await assertCommit(run,oldCommit)
   report.refChange='delete';report.status='partial';report.reasons.push('Ref deletion has no target commit; deployment or remote effects are not assessed.');return report
  }
  await assertCommit(run,newCommit)
  const shallow=(await run(['rev-parse','--is-shallow-repository'])).trim()==='true'
  if(shallow)report.reasons.push('Shallow history may omit outgoing commits and ancestry.')
  let baseAvailable=!zero(oldCommit)
  if(baseAvailable)try{await assertCommit(run,oldCommit)}catch{baseAvailable=false;report.reasons.push('Destination baseline commit is not available locally.')}
  report.refChange=zero(oldCommit)?'new-branch':'unknown'
  if(zero(oldCommit))report.reasons.push('New ref: no destination baseline; reachable commits may already exist remotely.')
  if(baseAvailable&&!shallow){
   const removed=await run(['rev-list','--max-count=1',oldCommit,'^'+newCommit,'--'])
   report.refChange=removed.trim()?'non-fast-forward':'update'
  }
  const changed=new Set()
  function include(raw,endpoint=false){
   const {changes,changesIncomplete}=parseChangedPaths(raw)
   if(changesIncomplete&&!report.reasons.includes('Some changes were excluded or truncated.'))report.reasons.push('Some changes were excluded or truncated.')
   for(const c of changes){
    if(!safePath(c.path)||(c.previousPath&&!safePath(c.previousPath))){if(!report.reasons.includes('Some changes were excluded or truncated.'))report.reasons.push('Some changes were excluded or truncated.');continue}
    const paths=[c.path,...(c.previousPath?[c.previousPath]:[])]
    if(changed.size+paths.filter(p=>!changed.has(p)).length>PUSH_LIMITS.changes){if(!report.reasons.includes('Changed-path limit reached.'))report.reasons.push('Changed-path limit reached.');continue}
    paths.forEach(p=>changed.add(p))
    if(endpoint)report.endpointChanges.push(c)
   }
  }
  if(baseAvailable)include(await run([...diffArgs,oldCommit,newCommit,'--']),true)
  // No remote contact: absent old baseline means only a bounded target-reachable candidate list.
  const ids=parseIds(await run(['rev-list','--max-count='+String(PUSH_LIMITS.commits+1),newCommit,...(baseAvailable?['^'+oldCommit]:[]),'--']),newCommit.length)
  if(ids.length>PUSH_LIMITS.commits)report.reasons.push('Outgoing commit limit reached.')
  report.outgoingCommits=ids.slice(0,PUSH_LIMITS.commits)
  for(const id of report.outgoingCommits){
   try{
    const row=(await run(['rev-list','--parents','-n','1',id,'--'])).trim().split(' ')
    if(row[0]!==id||row.length>65||row.some(x=>!isCommitId(x)))throw new Error('Invalid commit ancestry.')
    if(shallow&&row.length===1)throw new Error('Shallow boundary.')
    include(await run([...diffArgs,...(row.length>1?[row[1],id]:['--root',id]),'--']))
   }catch{if(!report.reasons.includes('Some commit changes could not be read.'))report.reasons.push('Some commit changes could not be read.')}
  }
  report.changedPaths=[...changed].sort()
  const mapped=new Set()
  for(const [role,commit] of [['target',newCommit],...(baseAvailable&&oldCommit!==newCommit?[['baseline',oldCommit]]:[])]){
   try{
    const {source,incomplete,eligible}=await readTree(run,commit,deadline)
    const graph=impact(graphFor(source),report.changedPaths)
    graph.matchedChangedPaths.forEach(p=>mapped.add(p))
    report.graphs.push({role,commit,eligibleSourceFiles:eligible,...graph,partial:incomplete||graph.truncated})
    if(incomplete||graph.truncated)report.reasons.push(role+' graph exceeded coverage or traversal bounds.')
    if(!graph.indexedFiles)report.reasons.push(role+' graph has no supported source files.')
   }catch{report.reasons.push(role+' graph could not be generated from the local commit.')}
  }
  report.unmappedChangedPaths=report.changedPaths.filter(p=>!mapped.has(p))
  if(report.unmappedChangedPaths.length)report.reasons.push('Some changed paths have no indexed source in either commit.')
  report.status=!report.graphs.length?'unavailable':report.reasons.length?'partial':'complete'
 }catch{report.reasons.push('Local Git data is unavailable, invalid or exceeded read limits. No push decision can be made.');report.status='unavailable'}
 return report
}
