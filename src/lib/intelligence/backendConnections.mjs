const PROVIDERS = Object.freeze({
  supabase: Object.freeze({ label:'Supabase', modes:['schema-metadata'], auth:'management-token-with-database-read', readOnly:true }),
  firebase: Object.freeze({ label:'Firebase', modes:['project-metadata'], auth:'oauth-access-token-with-firebase-readonly', readOnly:true }),
})
const MAX_RESPONSE_BYTES=2*1024*1024
const validRef=(provider,ref)=>typeof ref==='string'&&(provider==='supabase'?/^[a-z0-9]{20}$/.test(ref):/^(?:[a-z][a-z0-9-]{4,28}[a-z0-9]|[0-9]{6,20})$/.test(ref))
export function listBackendProviders(){return Object.entries(PROVIDERS).map(([id,value])=>({id,...value,modes:[...value.modes]}))}
export function createBackendConnectionDescriptor({provider,projectRef,enabled=false,credentialPresent=false}={}){
  if(!Object.hasOwn(PROVIDERS,provider))throw new TypeError('Unsupported backend provider.')
  if(!validRef(provider,projectRef))throw new TypeError('Invalid provider project reference.')
  if(typeof enabled!=='boolean'||typeof credentialPresent!=='boolean')throw new TypeError('Connection flags must be booleans.')
  return Object.freeze({provider,projectRef,enabled,credentialPresent,readOnly:true,requiresExplicitConsent:true,storesCredentials:false,requiresDevAtlasAccount:false,status:enabled?'configured':'disabled'})
}
export function evaluateBackendConnection(descriptor,{explicitConsent=false,credentialAvailable=false}={}){
  if(!descriptor||!Object.hasOwn(PROVIDERS,descriptor.provider)||!validRef(descriptor.provider,descriptor.projectRef)||typeof descriptor.enabled!=='boolean')throw new TypeError('Invalid backend connection descriptor.')
  if(typeof explicitConsent!=='boolean'||typeof credentialAvailable!=='boolean')throw new TypeError('Connection flags must be booleans.')
  const actions=[]
  if(!descriptor.enabled)actions.push('enable-backend-connection')
  if(!explicitConsent)actions.push('explicit-consent')
  if(!credentialAvailable)actions.push('provide-provider-credential')
  return Object.freeze({allowed:actions.length===0,actions,readOnly:true,requiresDevAtlasAccount:false,reason:actions.length?'Optional backend access needs enablement, consent and a provider credential.':'Local consent checks passed; provider authorization has not yet been verified.'})
}
async function boundedJson(response) {
  if(!response.body)throw new Error('Empty provider response.')
  const reader=response.body.getReader()
  const decoder=new TextDecoder()
  let bytes=0,text=''
  try {
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      bytes+=value.byteLength
      if(bytes>MAX_RESPONSE_BYTES){await reader.cancel();throw new Error('Metadata response exceeds the size limit.')}
      text+=decoder.decode(value,{stream:true})
    }
    text+=decoder.decode()
    return JSON.parse(text)
  } finally {reader.releaseLock()}
}
const validName=value=>typeof value==='string'&&/^[A-Za-z_][A-Za-z0-9_.-]{0,127}$/.test(value)
function schemaMetadata(data) {
  const definitions=data?.definitions??data?.components?.schemas
  if(!definitions||typeof definitions!=='object'||Array.isArray(definitions))throw new Error('Unsupported OpenAPI metadata response.')
  const names=Object.keys(definitions).filter(validName).sort()
  let truncated=names.length>500
  const objects=names.slice(0,500).map(name=>{
    const properties=definitions[name]?.properties
    const columns=properties&&typeof properties==='object'&&!Array.isArray(properties)?Object.keys(properties).filter(validName).sort():[]
    truncated ||= columns.length>100
    return {name,columns:columns.slice(0,100)}
  })
  return {objects,truncated}
}
function firebaseMetadata(data,ref){
  if(!data||!(data.projectId===ref||data.projectNumber===ref)||typeof data.projectId!=='string'||!validRef('firebase',data.projectId))throw new Error('Unexpected Firebase project metadata.')
  return {projectId:data.projectId,state:['ACTIVE','DELETED','STATE_UNSPECIFIED'].includes(data.state)?data.state:'UNKNOWN'}
}
// Only explicit metadata GETs, with fixed provider origins. No query, data rows,
// credentials in results/logs, redirects, configurable URLs or write operations.
export async function readBackendMetadata(descriptor,{explicitConsent=false,token,signal,fetchImpl=globalThis.fetch}={}){
  const credentialAvailable=typeof token==='string'&&/^[A-Za-z0-9._~+\/=-]{1,4096}$/.test(token)
  const access=evaluateBackendConnection(descriptor,{explicitConsent,credentialAvailable})
  if(!access.allowed)throw new Error('Backend metadata access is not enabled, consented, or credentialed.')
  const {provider,projectRef}=descriptor
  const url=provider==='supabase'
    ?'https://api.supabase.com/v1/projects/'+projectRef+'/database/openapi'
    :'https://firebase.googleapis.com/v1beta1/projects/'+projectRef
  let response,data
  try {
    response=await fetchImpl(url,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})
    if(!response.ok) {
      await response.body?.cancel()
      throw new Error('Provider rejected the request.')
    }
    data=await boundedJson(response)
  }catch {throw new Error('Backend metadata request failed or exceeded its limits. Check authorization, project reference, response size and network.')}
  let metadata
  try {metadata=provider==='supabase'?schemaMetadata(data):firebaseMetadata(data,projectRef)}
  catch {throw new Error('Provider returned an unsupported metadata response.')}
  return {schemaVersion:1,kind:'backend-metadata',provider,projectRef,status:'runtime-observed',observedAt:new Date().toISOString(),metadata,limitations:[provider==='supabase'?'OpenAPI-exposed schema objects only; not the complete database schema or proof of source-to-database binding.':'Firebase project metadata only; Firestore documents and schema are not requested.','Read-only describes DevAtlas requests, not the privileges of the supplied token.']}
}
