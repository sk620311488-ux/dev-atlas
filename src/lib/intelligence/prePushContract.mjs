import { isCommitId, isExcludedHistoryPath } from './gitHistoryContract.mjs'
import { isAuthorizedSourcePath } from './authorizedGithubContract.mjs'
export const PUSH_LIMITS=Object.freeze({commits:100,changes:500,filesPerTree:200,fileBytes:512*1024,sourceBytesPerTree:10*1024*1024,relationshipsPerDirection:150,nodes:150,depth:5,scanMs:45_000})
export const PUSH_REPORT_BYTES=4*1024*1024
const fail=()=>{throw new Error('Invalid DevAtlas pre-push advisory report.')}
const text=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n&&!/[\x00-\x1f\x7f]/.test(v)
const count=v=>Number.isSafeInteger(v)&&v>=0
const list=(v,n,f)=>{if(!Array.isArray(v)||v.length>n)fail();return v.map(f)}
const path=v=>{if(isExcludedHistoryPath(v)||!isAuthorizedSourcePath(v)||v.includes('\uFFFD'))fail();return v}
const str=(v,n)=>{if(!text(v,n))fail();return v}
const paths=v=>list(v,1000,path)
const status=v=>{if(!['verified','inferred'].includes(v))fail();return v}
const line=v=>{if(!count(v)||v===0)fail();return v}
function graph(v){
 if(!v||!['target','baseline'].includes(v.role)||!isCommitId(v.commit)||!count(v.indexedFiles)||!count(v.eligibleSourceFiles)||typeof v.partial!=='boolean'||typeof v.truncated!=='boolean'||!count(v.unresolved?.architecture)||!count(v.unresolved?.imports))fail()
 return {role:v.role,commit:v.commit,indexedFiles:v.indexedFiles,eligibleSourceFiles:v.eligibleSourceFiles,partial:v.partial,truncated:v.truncated,matchedChangedPaths:paths(v.matchedChangedPaths),affectedPaths:paths(v.affectedPaths),downstreamContextPaths:paths(v.downstreamContextPaths),unresolved:{architecture:v.unresolved.architecture,imports:v.unresolved.imports},
  nodes:list(v.nodes,PUSH_LIMITS.nodes,n=>{if(!n)fail();return {path:path(n.path),type:str(n.type,80),line:line(n.line),status:status(n.status)}}),
  relationships:list(v.relationships,2*PUSH_LIMITS.relationshipsPerDirection,e=>{if(!e||!['upstream','downstream'].includes(e.direction)||!count(e.depth)||e.depth<1||e.depth>PUSH_LIMITS.depth)fail();return {from:path(e.from),to:path(e.to),path:path(e.path),line:line(e.line),type:str(e.type,80),status:status(e.status),direction:e.direction,depth:e.depth,fromType:str(e.fromType,80),toType:str(e.toType,80)}})}
}
export function parsePushReport(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>PUSH_REPORT_BYTES)throw new Error('Pre-push report exceeds 4 MiB.')
 let v;try{v=JSON.parse(raw)}catch{fail()}
 if(!v||v.kind!=='pre-push-advisory'||v.schemaVersion!==1||v.advisory!==true||v.blocking!==false||!['complete','partial','unavailable'].includes(v.status)||!['unknown','new-branch','update','non-fast-forward','delete'].includes(v.refChange)||!(v.oldCommit===null||isCommitId(v.oldCommit))||!(v.newCommit===null||isCommitId(v.newCommit)))fail()
 const graphs=list(v.graphs,2,graph)
 if(new Set(graphs.map(g=>g.role)).size!==graphs.length||graphs.some(g=>g.commit!==(g.role==='target'?v.newCommit:v.oldCommit)))fail()
 return {schemaVersion:1,kind:'pre-push-advisory',advisory:true,blocking:false,status:v.status,refChange:v.refChange,oldCommit:v.oldCommit,newCommit:v.newCommit,graphs,
  reasons:list(v.reasons,40,r=>str(r,250)),changedPaths:paths(v.changedPaths),unmappedChangedPaths:paths(v.unmappedChangedPaths),outgoingCommits:list(v.outgoingCommits,PUSH_LIMITS.commits,id=>{if(!isCommitId(id))fail();return id}),
  endpointChanges:list(v.endpointChanges,PUSH_LIMITS.changes,c=>{if(!c||!['A','M','D','R','C','T','U','X','B'].includes(c.status))fail();return {status:c.status,path:path(c.path),...(['R','C'].includes(c.status)?{previousPath:path(c.previousPath)}:{})}})}
}
