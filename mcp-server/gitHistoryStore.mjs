import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { realpath, stat, lstat, open, rename, unlink } from 'node:fs/promises'
import { HISTORY_LIMITS, parseGitHistorySnapshot, validateGitHistory } from '../src/lib/intelligence/gitHistoryContract.mjs'
import { captureGitHistory, identifyHistoryRepository } from './gitHistory.mjs'

function inside(parent,child){
  const relative=path.relative(parent,child)
  return relative===''||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative))
}
async function location(repositoryPath,storeDirectory,explicitConsent){
  if(explicitConsent!==true)throw new Error('Explicit consent is required for local history storage.')
  if(typeof storeDirectory!=='string'||!path.isAbsolute(storeDirectory))throw new Error('Provide an existing absolute history-store directory outside the checkout.')
  const identity=await identifyHistoryRepository(repositoryPath)
  const directory=await realpath(storeDirectory)
  if(!(await stat(directory)).isDirectory()||inside(identity.root,directory)||inside(identity.gitDir,directory)||inside(identity.commonGitDir,directory)||directory===path.parse(directory).root)throw new Error('History store must be an existing directory outside the checkout and Git data directory.')
  return {...identity,file:path.join(directory,'devatlas-history-'+identity.repository.id+'.json')}
}
async function readSnapshot(file,repositoryId){
  let handle
  try {
    const info=await lstat(file)
    if(!info.isFile()||info.isSymbolicLink()||info.size>HISTORY_LIMITS.bytes)throw new Error('History store is not a bounded regular file.')
    handle=await open(file,'r')
    const data=await handle.stat()
    if(!data.isFile()||data.size>HISTORY_LIMITS.bytes||data.ino!==info.ino||data.dev!==info.dev)throw new Error('History store changed while opening.')
    const buffer=Buffer.alloc(data.size+1)
    const {bytesRead}=await handle.read(buffer,0,buffer.length,0)
    if(bytesRead!==data.size)throw new Error('History store changed while reading.')
    const snapshot=parseGitHistorySnapshot(buffer.subarray(0,bytesRead).toString('utf8'))
    if(snapshot.repository.id!==repositoryId)throw new Error('History store belongs to a different checkout.')
    return snapshot
  }catch(error){if(error?.code==='ENOENT')return null;throw error}
  finally {await handle?.close()}
}
async function withLock(file,operation){
  const lockPath=file+'.lock'
  let lock
  try {lock=await open(lockPath,'wx',0o600)}
  catch {throw new Error('History store is locked. Finish the other capture or remove a stale lock only after confirming no capture is running.')}
  try {return await operation()}
  finally {await lock.close();await unlink(lockPath)}
}
function mergeSnapshots(prior,current,retentionDays){
  const cutoff=Date.parse(current.updatedAt)-retentionDays*86400000
  const map=new Map()
  for(const c of prior?.commits??[])if(Date.parse(c.lastObservedAt)>=cutoff)map.set(c.id,c)
  for(const c of current.commits){
    const previous=map.get(c.id)
    map.set(c.id,c.changesIncomplete&&previous&&!previous.changesIncomplete?{...previous,lastObservedAt:c.lastObservedAt}:c)
  }
  const currentIds=new Set(current.commits.map(commit=>commit.id))
  // Preserve Git's current traversal order even when multiple commits share
  // the same second; append only previously retained, non-current commits.
  const commits=[...current.commits.map(commit=>map.get(commit.id)),...[...map.values()].filter(commit=>!currentIds.has(commit.id)).sort((a,b)=>Date.parse(b.lastObservedAt)-Date.parse(a.lastObservedAt)||Date.parse(b.committedAt)-Date.parse(a.committedAt))].slice(0,HISTORY_LIMITS.commits)
  const observations=[...(prior?.observations??[]).filter(item=>Date.parse(item.observedAt)>=cutoff),...current.observations].slice(-HISTORY_LIMITS.observations)
  const result=validateGitHistory({...current,commits,observations})
  let json=JSON.stringify(result)
  while(Buffer.byteLength(json)>HISTORY_LIMITS.bytes){
    // Retain the latest observation, prune older retained history first.
    if(result.observations.length>1)result.observations.shift()
    else if(result.commits.length)result.commits.pop()
    else throw new Error('Latest Git observation exceeds the storage limit.')
    result.observations.at(-1).captureTruncated=true
    json=JSON.stringify(result)
  }
  return {result,json}
}
async function atomicWrite(file,json){
  const temporary=file+'.'+randomUUID()+'.tmp'
  let handle
  try {
    handle=await open(temporary,'wx',0o600)
    await handle.writeFile(json,'utf8')
    await handle.sync()
    await handle.close();handle=null
    await rename(temporary,file)
  }finally {await handle?.close();await unlink(temporary).catch(error=>{if(error.code!=='ENOENT')throw error})}
}
export async function saveGitHistory(repositoryPath,storeDirectory,{explicitConsent=false,limit=100,retentionDays=HISTORY_LIMITS.retentionDays}={}){
  if(!Number.isInteger(retentionDays)||retentionDays<1||retentionDays>HISTORY_LIMITS.retentionDays)throw new RangeError('Retention days must be between 1 and 90.')
  const {file,repository}=await location(repositoryPath,storeDirectory,explicitConsent)
  return withLock(file,async()=>{
    const previous=await readSnapshot(file,repository.id)
    const current=await captureGitHistory(repositoryPath,{explicitConsent,limit})
    if(current.repository.id!==repository.id)throw new Error('Checkout identity changed during capture.')
    const {result,json}=mergeSnapshots(previous,current,retentionDays)
    await atomicWrite(file,json)
    return {file,snapshot:result}
  })
}
export async function loadGitHistory(repositoryPath,storeDirectory,{explicitConsent=false}={}){
  const {file,repository}=await location(repositoryPath,storeDirectory,explicitConsent)
  return readSnapshot(file,repository.id)
}
export async function purgeGitHistory(repositoryPath,storeDirectory,{explicitConsent=false}={}){
  const {file,repository}=await location(repositoryPath,storeDirectory,explicitConsent)
  return withLock(file,async()=>{
    const snapshot=await readSnapshot(file,repository.id)
    if(!snapshot)return false
    await unlink(file)
    return true
  })
}
