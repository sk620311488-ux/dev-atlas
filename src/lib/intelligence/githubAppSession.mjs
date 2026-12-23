const API='https://api.github.com'
export const GITHUB_DEVICE_LIMITS=Object.freeze({sessionMs:15*60*1000,responseBytes:8*1024*1024,installations:100,repositories:200})
function fail(message){throw new Error(message)}
function validToken(token){return typeof token==='string'&&/^ghu_[A-Za-z0-9_]{10,512}$/.test(token)}
export async function boundedGithubJson(fetcher,url,options={},maxBytes=GITHUB_DEVICE_LIMITS.responseBytes){
 let response
 try{response=await fetcher(url,{...options,redirect:'error',cache:'no-store',signal:options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})}
 catch{fail('GitHub request failed, timed out, was canceled, or redirected.')}
 if(!response.ok){
  await response.body?.cancel().catch(()=>{})
  if(response.status===401)fail('GitHub authorization expired or was revoked.')
  if(response.status===403||response.status===429)fail('GitHub denied access or rate-limited this request.')
  if(response.status===404)fail('GitHub resource not found or not authorized.')
  fail('GitHub request failed (HTTP '+response.status+').')
 }
 if(!response.body)fail('GitHub returned no response body.')
 const reader=response.body.getReader(),decoder=new TextDecoder()
 let bytes=0,text=''
 try{
  while(true){
   const {value,done}=await reader.read();if(done)break
   bytes+=value.byteLength
   if(bytes>maxBytes){await reader.cancel();fail('GitHub response exceeded the configured limit.')}
   text+=decoder.decode(value,{stream:true})
  }
  text+=decoder.decode()
  return JSON.parse(text)
 }catch{fail('GitHub response was invalid, incomplete, or exceeded the configured limit.')}
 finally{reader.releaseLock()}
}
export function createGithubSession(token,{fetcher=globalThis.fetch,signal,clock=Date.now,expiresAt=Date.now()+GITHUB_DEVICE_LIMITS.sessionMs}={}){
 if(!validToken(token))fail('Expected GitHub App user access token.')
 let credential=token
 token=null
 let requests=0
 const allowedPath=/^\/(?:user(?:\/installations(?:\/\d+\/repositories)?)?|repos\/[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+\/(?:branches\/[^/?#]+|git\/(?:trees|blobs)\/[a-f0-9]{40}))$/
 async function get(path,query={},maxBytes){
  if(!credential||signal?.aborted||clock()>=expiresAt)fail('GitHub session is closed, canceled or expired.')
  if(!allowedPath.test(path)||path.includes('/../')||path.includes('/./'))fail('Unsupported GitHub API endpoint.')
  if(++requests>250)fail('GitHub session reached the request limit.')
  const url=new URL(API+path)
  for(const [name,value] of Object.entries(query)){
   if(!['per_page','page','recursive'].includes(name)||!Number.isInteger(value)||value<1||value>100)fail('Unsupported GitHub API query.')
   url.searchParams.set(name,String(value))
  }
  try{return await boundedGithubJson(fetcher,url.href,{method:'GET',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+credential,'X-GitHub-Api-Version':'2022-11-28'},credentials:'omit',referrerPolicy:'no-referrer',signal},maxBytes)}
  catch(error){if(/expired|revoked/.test(error.message))credential=null;throw error}
 }
 return Object.freeze({get,disconnect(){credential=null}})
}
export function allowsReadOnlyInstallation(installation){
 const permissions=installation?.permissions
 return Number.isSafeInteger(installation?.id)&&installation.id>0&&!installation.suspended_at&&permissions&&typeof permissions==='object'&&!Array.isArray(permissions)&&permissions.contents==='read'&&permissions.metadata==='read'&&Object.keys(permissions).every(key=>['contents','metadata'].includes(key)&&permissions[key]==='read')
}
