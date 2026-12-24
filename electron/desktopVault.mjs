// Windows-only, OS-encrypted local storage. No plaintext fallback.
import {mkdir,readFile,writeFile,rename,unlink,readdir,stat} from 'node:fs/promises'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {AUTHORIZED_GRAPH_LIMITS,parseAuthorizedGraph,validateAuthorizedGraph} from '../src/lib/intelligence/authorizedGithubContract.mjs'
const MAX_GRAPHS=16
const MAX_ENCRYPTED=AUTHORIZED_GRAPH_LIMITS.bytes+1024*1024
const graphId=graph=>createHash('sha256').update(graph.repository+'\0'+graph.branch).digest('hex')
function validSession(value){
 return value?.version===1&&typeof value.accessToken==='string'&&/^ghu_[A-Za-z0-9_]{10,512}$/.test(value.accessToken)&&typeof value.refreshToken==='string'&&/^ghr_[A-Za-z0-9_]{10,512}$/.test(value.refreshToken)&&Number.isFinite(value.accessUntil)&&Number.isFinite(value.refreshUntil)
}
export function createDesktopVault({root,safeStorage,platform=process.platform}){
 const dir=path.join(root,'private-local-v1'),graphs=path.join(dir,'graphs'),session=path.join(dir,'github.bin')
 const available=()=>platform==='win32'&&safeStorage.isEncryptionAvailable()
 function demand(){if(!available())throw Error('Windows secure storage is unavailable. Nothing was saved.')}
 async function read(file,maxBytes){demand();try{if((await stat(file)).size>maxBytes)throw Error('Encrypted item too large.');return safeStorage.decryptString(await readFile(file))}catch(error){if(error.code==='ENOENT')return null;throw Error('Unable to read encrypted local data.')}}
 async function put(file,value,maxBytes){
  demand();const bytes=safeStorage.encryptString(value);if(bytes.length>maxBytes)throw Error('Local item exceeds storage limit.')
  await mkdir(path.dirname(file),{recursive:true});const tmp=file+'.'+randomUUID()+'.tmp'
  try{await writeFile(tmp,bytes,{flag:'wx',mode:0o600});await rename(tmp,file)}finally{await unlink(tmp).catch(()=>{})}
 }
 const remove=async file=>{try{await unlink(file)}catch(e){if(e.code!=='ENOENT')throw Error('Unable to delete encrypted local data.')}}
 async function sessionLoad(){const raw=await read(session,128*1024);if(raw===null)return null;let parsed;try{parsed=JSON.parse(raw)}catch{throw Error('Stored authorization is invalid.')}if(!validSession(parsed))throw Error('Stored authorization is invalid.');return parsed}
 async function sessionSave(value){if(!validSession(value))throw Error('Invalid persistent grant.');await put(session,JSON.stringify(value),128*1024)}
 async function ids(){demand();try{return (await readdir(graphs)).filter(n=>/^[a-f0-9]{64}\.bin$/.test(n)).map(n=>n.slice(0,-4))}catch(e){if(e.code==='ENOENT')return [];throw Error('Unable to read saved graphs.')}}
 function fileFor(id){if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw Error('Invalid saved graph.');return path.join(graphs,id+'.bin')}
 async function graphLoad(id){const raw=await read(fileFor(id),MAX_ENCRYPTED);if(raw===null)throw Error('Saved graph not found.');const graph=parseAuthorizedGraph(raw);if(graphId(graph)!==id)throw Error('Saved graph identity mismatch.');return graph}
 const summary=(graph,id=graphId(graph))=>({id,repository:graph.repository,branch:graph.branch,commit:graph.commit,generatedAt:graph.generatedAt,files:graph.files.length})
 async function graphList(){const result=[];for(const id of (await ids()).slice(0,MAX_GRAPHS)){try{result.push(summary(await graphLoad(id),id))}catch{}}return result.sort((a,b)=>Date.parse(b.generatedAt)-Date.parse(a.generatedAt))}
 async function graphSave(value){
  demand();const graph=validateAuthorizedGraph(value),raw=JSON.stringify(graph)
  if(Buffer.byteLength(raw)>AUTHORIZED_GRAPH_LIMITS.bytes)throw Error('Graph exceeds storage limit.')
  const id=graphId(graph),known=await ids()
  if(!known.includes(id)&&known.length>=MAX_GRAPHS)throw Error('Saved graph library is full (16). Remove an old graph before saving a new one.')
  await put(fileFor(id),raw,MAX_ENCRYPTED);return summary(graph,id)
 }
 return Object.freeze({available,sessionLoad,sessionSave,sessionForget:()=>remove(session),graphList,graphLoad,graphSave,graphDelete:id=>remove(fileFor(id))})
}
