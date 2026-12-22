import {createHash} from 'node:crypto'
import {buildDependencyGraph} from '../src/lib/dependencyGraph.mjs'
import {languageForPath,buildAdditionalDependencyGraph} from '../src/lib/languages/adapters.mjs'
import {analyzeFullStackArchitecture} from '../src/lib/intelligence/fullStackArchitecture.mjs'
import {AUTHORIZED_GRAPH_LIMITS,isGithubFullName,isAuthorizedSourcePath,validateAuthorizedGraph} from '../src/lib/intelligence/authorizedGithubContract.mjs'
import {allowsReadOnlyInstallation} from './githubDeviceAuthorization.mjs'

const MAX_FILE_BYTES=512*1024,MAX_SOURCE_BYTES=10*1024*1024
const SHA=/^[a-f0-9]{40}$/
const LOGIN=/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/
const MANIFESTS=new Set(['pubspec.yaml','go.mod'])
function language(path){return languageForPath(path)??(/\.sql$/i.test(path)?'sql':MANIFESTS.has(path.split('/').at(-1))?'config':null)}
function validBranch(branch){return typeof branch==='string'&&branch.length>0&&branch.length<=256&&!/[\x00-\x20\x7f~^:?*\[\\]/.test(branch)&&!branch.includes('..')&&!branch.includes('@{')&&!branch.startsWith('-')&&!branch.endsWith('.')&&!branch.split('/').some(part=>!part||part.startsWith('.')||part.endsWith('.lock'))}
export async function discoverGithubInstallations(session){
 const profile=await session.get('/user',{},128*1024)
 if(typeof profile?.login!=='string'||!LOGIN.test(profile.login))throw new Error('GitHub account identity could not be verified.')
 const data=await session.get('/user/installations',{per_page:100,page:1})
 if(!Array.isArray(data?.installations))throw new Error('Invalid GitHub installations response.')
 const installations=data.installations.slice(0,100).filter(allowsReadOnlyInstallation).map(item=>({id:item.id,account:LOGIN.test(item.account?.login??'')?item.account.login:'(unknown)',selection:item.repository_selection==='selected'?'selected':'all'}))
 return {account:profile.login,installations,truncated:Number(data.total_count)>100}
}
export async function discoverInstallationRepositories(session,installationId){
 if(!Number.isSafeInteger(installationId)||installationId<1)throw new Error('Select a valid installation.')
 // Check fresh installation permissions, not a caller-provided permission flag.
 const available=await discoverGithubInstallations(session)
 if(!available.installations.some(item=>item.id===installationId))throw new Error('Installation is unavailable or is not limited to Contents and Metadata read access.')
 const repositories=[]
 let truncated=false
 for(let page=1;page<=2;page++){
  const data=await session.get('/user/installations/'+installationId+'/repositories',{per_page:100,page})
  if(!Array.isArray(data?.repositories))throw new Error('Invalid GitHub repository list.')
  for(const item of data.repositories.slice(0,100)){
   if(isGithubFullName(item.full_name)&&validBranch(item.default_branch)&&item.permissions?.pull===true)repositories.push({name:item.full_name,branch:item.default_branch,private:item.private===true})
  }
  if(data.repositories.length<100)break
  if(page===2)truncated=Number(data.total_count)>200||data.repositories.length===100
 }
 return {account:available.account,repositories,truncated}
}
function decodeBlob(data,entry){
 if(data?.encoding!=='base64'||data.sha!==entry.sha||data.size!==entry.size||typeof data.content!=='string')throw new Error('Unexpected GitHub blob metadata.')
 const encoded=data.content.replace(/\s/g,'')
 if(!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)||encoded.length>Math.ceil(MAX_FILE_BYTES/3)*4+4)throw new Error('Invalid GitHub blob encoding.')
 const bytes=Buffer.from(encoded,'base64')
 if(bytes.length!==entry.size)throw new Error('GitHub blob size mismatch.')
 const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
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
export async function importAuthorizedGithubGraph(session,{installationId,repository,branch,confirmImport,signal}={}){
 if(!isGithubFullName(repository)||typeof confirmImport!=='function')throw new Error('Select an authorized repository and explicitly confirm source import.')
 const discovery=await discoverInstallationRepositories(session,installationId)
 const selected=discovery.repositories.find(item=>item.name.toLowerCase()===repository.toLowerCase())
 if(!selected)throw new Error('Selected repository is not in the authorized installation discovery window.')
 const selectedBranch=branch||selected.branch
 if(!validBranch(selectedBranch))throw new Error('Invalid branch name.')
 if(await confirmImport({account:discovery.account,repository:selected.name,branch:selectedBranch,private:selected.private})!==true)throw new Error('Private repository import canceled.')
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
  const content=decodeBlob(data,entry)
  if(content===null){partial=true;continue}
  bytes+=entry.size;source.push({path:entry.path,language:language(entry.path),content})
 }
 if(!source.some(file=>file.language!=='config'))throw new Error('No supported source files were available within the import limits.')
 const graph=makeGraph(source,selected.name,selectedBranch,commit,partial)
 if(Buffer.byteLength(JSON.stringify(graph))>AUTHORIZED_GRAPH_LIMITS.bytes)throw new Error('Analysis snapshot exceeds the export size limit; choose a smaller repository.')
 return graph
}
