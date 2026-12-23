import {createBackendConnectionDescriptor,readBackendMetadata} from './backendConnections.mjs'
const validRef=(provider,value)=>typeof value==='string'&&(provider==='supabase'?/^[a-z0-9]{20}$/.test(value):/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(value))
export async function discoverOAuthBackendProjects({provider,token,signal,fetcher=globalThis.fetch}){
 if(!['supabase','firebase'].includes(provider)||typeof token!=='string'||! /^[A-Za-z0-9._~+\/=-]{10,4096}$/.test(token))throw Error('Invalid provider authorization.')
 const results=new Map();let next='',truncated=false
 for(let page=0;page<5;page++){
  const url=new URL(provider==='supabase'?'https://api.supabase.com/v1/projects':'https://firebase.googleapis.com/v1beta1/projects')
  if(provider==='firebase'){url.searchParams.set('pageSize','100');if(next)url.searchParams.set('pageToken',next)}
  const res=await fetcher(url.href,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})
  if(!res.ok||!res.body){await res.body?.cancel();throw Error('Project discovery failed.')}
  const reader=res.body.getReader(),decoder=new TextDecoder();let bytes=0,text=''
  try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>4*1024*1024){await reader.cancel();throw Error('Project list too large.')}text+=decoder.decode(value,{stream:true})}}finally{reader.releaseLock()}
  const data=JSON.parse(text+decoder.decode()),items=provider==='supabase'?data:data.results??[]
  if(!Array.isArray(items))throw Error('Invalid project list.')
  for(const item of items){
   const ref=provider==='supabase'?(item.ref??item.id):item.projectId
   if(!validRef(provider,ref))continue
   if(results.size>=500){truncated=true;break}
   const name=provider==='supabase'?item.name:item.displayName
   results.set(ref,{ref,name:typeof name==='string'?name.slice(0,100):ref})
  }
  if(provider==='supabase')break
  next=data.nextPageToken
  if(!next)break
  if(typeof next!=='string'||next.length>2048)throw Error('Invalid project page token.')
  if(page===4)truncated=true
 }
 return {projects:[...results.values()],truncated}
}
export async function readOAuthBackendGraph({provider,projectRef,token,consent,signal,fetcher=globalThis.fetch}){
 const descriptor=createBackendConnectionDescriptor({provider,projectRef,enabled:true})
 return readBackendMetadata(descriptor,{explicitConsent:consent,token,signal,fetchImpl:fetcher})
}
