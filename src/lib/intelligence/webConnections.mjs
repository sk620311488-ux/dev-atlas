import {isGithubFullName} from './authorizedGithubContract.mjs'
import {scanAuthorizedRepository,validBranch} from './authorizedGithubScan.mjs'
import {createBackendConnectionDescriptor,readBackendMetadata} from './backendConnections.mjs'

const SHA=/^[a-f0-9]{40}$/
const LOGIN=/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/
async function jsonWithin(response,limit){
 if(!response.body)throw new Error('Empty GitHub response.')
 const reader=response.body.getReader(),decoder=new TextDecoder()
 let text='',bytes=0
 try{
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   bytes+=value.byteLength
   if(bytes>limit){await reader.cancel();throw new Error('GitHub response exceeds the size limit.')}
   text+=decoder.decode(value,{stream:true})
  }
  return JSON.parse(text+decoder.decode())
 }finally{reader.releaseLock()}
}
// Metadata-only discovery. Never follow provider-supplied URLs or read source here.
export async function discoverWebGithubRepositories({token,consent,signal,fetchImpl=globalThis.fetch}={}){
 if(consent!==true)throw new Error('Explicit repository discovery consent required.')
 if(typeof token!=='string'||!/^github_pat_[A-Za-z0-9_]{20,250}$/.test(token))throw new Error('A fine-grained GitHub personal access token is required.')
 async function get(path,params,limit){
  if(signal?.aborted)throw new Error('GitHub discovery canceled.')
  const url=new URL('https://api.github.com'+path)
  for(const [key,value] of Object.entries(params))url.searchParams.set(key,String(value))
  try{
   const response=await fetchImpl(url.href,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})
   if(!response.ok){await response.body?.cancel();throw new Error('Provider rejected request.')}
   return await jsonWithin(response,limit)
  }catch{throw new Error('GitHub discovery failed. Check token scope, expiry, network and rate limit.')}
 }
 const account=await get('/user',{},128*1024)
 if(!LOGIN.test(account?.login??''))throw new Error('GitHub account could not be verified.')
 const repositories=new Map()
 let truncated=false
 for(let page=1;page<=5;page++){
  const items=await get('/user/repos',{per_page:100,page,sort:'updated',direction:'desc',affiliation:'owner,collaborator,organization_member'},8*1024*1024)
  if(!Array.isArray(items)||items.length>100)throw new Error('GitHub returned an unexpected repository list.')
  for(const item of items){
   if(!isGithubFullName(item?.full_name)||!validBranch(item.default_branch)||typeof item.private!=='boolean'||item.permissions?.pull===false)continue
   repositories.set(item.full_name.toLowerCase(),{name:item.full_name,branch:item.default_branch,private:item.private})
  }
  if(items.length<100)break
  if(page===5)truncated=true
 }
 if(signal?.aborted)throw new Error('GitHub discovery canceled.')
 return {account:account.login,repositories:[...repositories.values()],truncated}
}

// One-shot, GET-only browser access; the token is never returned, stored or
// sent to a DevAtlas server. The request paths are generated internally.
export async function importWebGithubGraph({repository,branch='',token,consent,signal,fetchImpl=globalThis.fetch}={}){
 if(consent!==true||!isGithubFullName(repository)||branch&&!validBranch(branch))throw new Error('Select a repository and explicitly consent to source import.')
 if(typeof token!=='string'||!/^github_pat_[A-Za-z0-9_]{20,250}$/.test(token))throw new Error('A fine-grained GitHub personal access token is required.')
 const prefix='/repos/'+repository
 let selectedPrefix=prefix,selectedBranch=''
 const get=async(path,params={},limit=8*1024*1024)=>{
  if(signal?.aborted)throw new Error('GitHub import canceled.')
  const suffix=path.startsWith(selectedPrefix+'/')?path.slice(selectedPrefix.length+1):''
  const allowed=path==='/user'||path===prefix||Boolean(selectedBranch&&suffix==='branches/'+encodeURIComponent(selectedBranch))||(/^git\/(?:trees|blobs)\/[a-f0-9]{40}$/.test(suffix))
  if(!allowed)throw new Error('Invalid GitHub request path.')
  const url=new URL('https://api.github.com'+path)
  for(const [key,value] of Object.entries(params))url.searchParams.set(key,String(value))
  try{
   const response=await fetchImpl(url.href,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})
   if(!response.ok){await response.body?.cancel();throw new Error('Provider rejected request.')}
   return await jsonWithin(response,limit)
  }catch{throw new Error('GitHub read failed. Check the repository, token permissions, rate limit and network.')}
 }
 const account=await get('/user',{},128*1024)
 if(!LOGIN.test(account?.login??''))throw new Error('GitHub account could not be verified.')
 const meta=await get(prefix,{},512*1024)
 if(!isGithubFullName(meta?.full_name)||meta.full_name.toLowerCase()!==repository.toLowerCase()||!validBranch(meta.default_branch))throw new Error('GitHub returned an unexpected repository.')
 const selected={name:meta.full_name,branch:meta.default_branch,private:meta.private===true}
 selectedPrefix='/repos/'+selected.name;selectedBranch=branch||selected.branch
 const graph=await scanAuthorizedRepository({get},selected,selectedBranch,signal)
 if(!SHA.test(graph.commit)||signal?.aborted)throw new Error('GitHub import canceled or invalid commit.')
 return {account:account.login,graph}
}

export async function readWebBackendMetadata({provider,projectRef,token,consent,signal,fetchImpl=globalThis.fetch}={}){
 if(consent!==true)throw new Error('Explicit provider consent required.')
 // Never accept database API keys, JWTs or service account keys in this pane.
 // Scoped vs legacy Supabase PAT privileges cannot be proven from its prefix.
 const valid=typeof token==='string'&&(provider==='supabase'?/^sbp_[A-Za-z0-9_-]{10,4092}$/.test(token):/^ya29\.[A-Za-z0-9._~-]{10,4091}$/.test(token))
 if(!valid)throw new Error('Use a scoped Supabase management PAT or a short-lived Firebase OAuth token, not a project API key.')
 const descriptor=createBackendConnectionDescriptor({provider,projectRef,enabled:true})
 return readBackendMetadata(descriptor,{explicitConsent:true,token,signal,fetchImpl})
}
