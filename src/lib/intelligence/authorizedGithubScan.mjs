import {buildDependencyGraph} from '../dependencyGraph.mjs'
import {languageForPath,buildAdditionalDependencyGraph} from '../languages/adapters.mjs'
import {analyzeFullStackArchitecture} from '../intelligence/fullStackArchitecture.mjs'
import {AUTHORIZED_GRAPH_LIMITS,isGithubFullName,isAuthorizedSourcePath,validateAuthorizedGraph} from './authorizedGithubContract.mjs'

const MAX_FILE_BYTES=512*1024,MAX_SOURCE_BYTES=10*1024*1024
const SHA=/^[a-f0-9]{40}$/
const MANIFESTS=new Set(['pubspec.yaml','go.mod'])
function language(path){return languageForPath(path)??(/\.sql$/i.test(path)?'sql':MANIFESTS.has(path.split('/').at(-1))?'config':null)}
export function validBranch(branch){return typeof branch==='string'&&branch.length>0&&branch.length<=256&&!/[\x00-\x20\x7f~^:?*\[\\]/.test(branch)&&!branch.includes('..')&&!branch.includes('@{')&&!branch.startsWith('-')&&!branch.endsWith('.')&&!branch.split('/').some(part=>!part||part.startsWith('.')||part.endsWith('.lock'))}
async function decodeBlob(data,entry){
 if(data?.encoding!=='base64'||data.sha!==entry.sha||data.size!==entry.size||typeof data.content!=='string')throw new Error('Unexpected GitHub blob metadata.')
 const encoded=data.content.replace(/\s/g,'')
 if(!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)||encoded.length>Math.ceil(MAX_FILE_BYTES/3)*4+4)throw new Error('Invalid GitHub blob encoding.')
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 if(bytes.length!==entry.size)throw new Error('GitHub blob size mismatch.')
 const header=new TextEncoder().encode('blob '+bytes.length+'\0')
 const input=new Uint8Array(header.length+bytes.length);input.set(header);input.set(bytes,header.length)
 const hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-1',input)),b=>b.toString(16).padStart(2,'0')).join('')
 if(hash!==entry.sha)throw new Error('GitHub blob content hash mismatch.')
 if(bytes.includes(0))return null
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{return null}
}
function makeGraph(source,repository,branch,commit,partial){
 const manifest=source.find(file=>file.path==='pubspec.yaml')
 const packageName=manifest?.content.match(/^name:\s*([A-Za-z0-9_]+)/m)?.[1]??''
 const goModules=source.filter(file=>file.path.endsWith('go.mod')).flatMap(file=>{const module=file.content.match(/^module\s+([^\s]+)/m)?.[1];return module?[{module,directory:file.path.split('/').slice(0,-1).join('/')}]:[]})
 const sourceFiles=source.filter(file=>file.language!=='config')
 const base=buildDependencyGraph(sourceFiles.filter(file=>['dart','python'].includes(file.language)),{packageName})
 const more=buildAdditionalDependencyGraph(sourceFiles,goModules)
 const architecture=analyzeFullStackArchitecture(sourceFiles)
 const dependencies=[...base.edges,...more.edges]
 const nodes=architecture.nodes.slice(0,AUTHORIZED_GRAPH_LIMITS.nodes).map(n=>({id:n.id,label:n.label,type:n.type,path:n.evidence.path,line:n.evidence.lineStart,status:n.evidence.status}))
 const ids=new Set(nodes.map(n=>n.id))
 const edges=architecture.edges.filter(e=>ids.has(e.from)&&ids.has(e.to)).slice(0,AUTHORIZED_GRAPH_LIMITS.edges).map(e=>({id:e.id,from:e.from,to:e.to,type:e.type,path:e.evidence.path,line:e.evidence.lineStart,status:e.status}))
 return validateAuthorizedGraph({schemaVersion:1,kind:'authorized-github-graph',repository,branch,commit,generatedAt:new Date().toISOString(),files:sourceFiles.map(({path,language})=>({path,language})),dependencies:dependencies.slice(0,AUTHORIZED_GRAPH_LIMITS.edges).map(e=>({from:e.from,to:e.to,line:e.line,status:e.status})),nodes,edges,partial:partial||architecture.summary.truncated||architecture.nodes.length>nodes.length||architecture.edges.length>edges.length||dependencies.length>AUTHORIZED_GRAPH_LIMITS.edges})
}
export async function scanAuthorizedRepository(session,selected,selectedBranch,signal){
 if(!isGithubFullName(selected?.name)||!validBranch(selectedBranch))throw new Error('Invalid repository or branch.')
 if(signal?.aborted)throw new Error('Private repository import canceled.')
 const repoPath='/repos/'+selected.name
 const branchData=await session.get(repoPath+'/branches/'+encodeURIComponent(selectedBranch),{},512*1024)
 const commit=branchData?.commit?.sha,treeHash=branchData?.commit?.commit?.tree?.sha
 if(!SHA.test(commit??'')||!SHA.test(treeHash??''))throw new Error('GitHub branch did not return a valid commit and tree.')
 const tree=await session.get(repoPath+'/git/trees/'+treeHash,{recursive:1})
 if(tree?.truncated===true)throw new Error('GitHub truncated the selected tree; choose a smaller repository or use local folder import.')
 if(tree?.sha!==treeHash||!Array.isArray(tree.tree))throw new Error('Unexpected GitHub tree response.')
 const candidates=tree.tree.filter(entry=>entry?.type==='blob'&&['100644','100755'].includes(entry.mode)&&isAuthorizedSourcePath(entry.path)&&language(entry.path))
 const source=[],seen=new Set()
 let partial=candidates.length>AUTHORIZED_GRAPH_LIMITS.files,bytes=0
 for(const entry of candidates.slice(0,AUTHORIZED_GRAPH_LIMITS.files)){
  if(signal?.aborted)throw new Error('Private repository import canceled.')
  if(seen.has(entry.path)||!SHA.test(entry.sha??'')||!Number.isInteger(entry.size)||entry.size<0||entry.size>MAX_FILE_BYTES||bytes+entry.size>MAX_SOURCE_BYTES){partial=true;continue}
  seen.add(entry.path)
  const data=await session.get(repoPath+'/git/blobs/'+entry.sha,{},1024*1024)
  const content=await decodeBlob(data,entry)
  if(content===null){partial=true;continue}
  bytes+=entry.size;source.push({path:entry.path,language:language(entry.path),content})
 }
 if(!source.some(file=>file.language!=='config'))throw new Error('No supported source files were available within the import limits.')
 const graph=makeGraph(source,selected.name,selectedBranch,commit,partial)
 if(new TextEncoder().encode(JSON.stringify(graph)).length>AUTHORIZED_GRAPH_LIMITS.bytes)throw new Error('Analysis snapshot exceeds the export size limit; choose a smaller repository.')
 return graph
}
