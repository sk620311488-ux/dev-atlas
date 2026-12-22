const PROVIDERS = Object.freeze({
 supabase: Object.freeze({ label:'Supabase', modes:['schema-metadata'], auth:'user-supplied-project-credentials', readOnly:true }),
 firebase: Object.freeze({ label:'Firebase', modes:['project-metadata','firestore-schema-observation'], auth:'user-supplied-project-credentials', readOnly:true }),
})
export function listBackendProviders(){return Object.entries(PROVIDERS).map(([id,value])=>({id,...value,modes:[...value.modes]}))}
export function createBackendConnectionDescriptor({provider,projectRef,enabled=false,credentialPresent=false}={}){
 if(!Object.hasOwn(PROVIDERS,provider)) throw new TypeError('Unsupported backend provider.')
 if(typeof projectRef!=='string'||!projectRef.trim()) throw new TypeError('A project reference is required.')
 if(typeof enabled!=='boolean'||typeof credentialPresent!=='boolean') throw new TypeError('Connection flags must be booleans.')
 return Object.freeze({provider,projectRef:projectRef.trim(),enabled,credentialPresent,readOnly:true,requiresExplicitConsent:true,storesCredentials:false,requiresDevAtlasAccount:false,status:enabled?'configured':'disabled'})
}
export function evaluateBackendConnection(descriptor,{explicitConsent=false,credentialAvailable=false}={}){
 if(!descriptor||!Object.hasOwn(PROVIDERS,descriptor.provider)) throw new TypeError('Invalid backend connection descriptor.')
 const actions=[]
 if(!descriptor.enabled) actions.push('enable-backend-connection')
 if(!explicitConsent) actions.push('explicit-consent')
 if(!credentialAvailable) actions.push('provide-provider-credential')
 return Object.freeze({allowed:actions.length===0,actions,readOnly:true,requiresDevAtlasAccount:false,reason:actions.length?'Optional backend access is not active until enabled, consented to, and supplied with a credential.':'Read-only provider access is enabled for this session.'})
}
