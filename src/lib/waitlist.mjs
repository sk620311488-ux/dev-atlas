export function normalizeWaitlistEmail(value){
  if(typeof value!=='string')return null
  const email=value.trim()
  if(email.length>254||!/^\S+@\S+\.\S+$/.test(email)||/[<>"(),;:\[\]\\]/.test(email)||email.split('@').length!==2)return null
  const [local,domain]=email.split('@')
  if(!local||local.length>64||local.startsWith('.')||local.endsWith('.')||local.includes('..')||!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local))return null
  if(!domain.split('.').every(label=>/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label)))return null
  return local+'@'+domain.toLowerCase()
}
export function validWaitlistEndpoint(value){
  return typeof value==='string'&&/^https:\/\/[a-z0-9]{20}\.supabase\.co\/functions\/v1\/devatlas-waitlist$/.test(value)
}
export async function joinWaitlist({endpoint,publicKey,email,consent,honey='',fetchImpl=globalThis.fetch,signal}){
  const address=normalizeWaitlistEmail(email)
  if(!address||consent!==true||honey!=='')throw new Error('Enter a valid email and agree to receive DevAtlas updates.')
  if(!validWaitlistEndpoint(endpoint)||typeof publicKey!=='string'||!publicKey.startsWith('eyJ'))throw new Error('Waitlist registration is not available yet.')
  try{
    const result=await fetchImpl(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+publicKey,'apikey':publicKey},body:JSON.stringify({email:address,consent:true,website:honey}),redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})
    if(!result.ok)throw Error('waitlist request rejected')
    const reply=await result.json()
    if(reply?.accepted!==true)throw Error('unexpected response')
    return true
  }catch{throw new Error('Unable to register right now. Please try again later.')}
}
