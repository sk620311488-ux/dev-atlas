const CALLBACK='https://skdevforge.github.io/dev-atlas/oauth-callback.html'
const ORIGIN='https://skdevforge.github.io'
const FIREBASE_SCOPE='https://www.googleapis.com/auth/firebase.readonly'
const endpoints={github:'https://github.com/login/oauth/access_token',supabase:'https://api.supabase.com/v1/oauth/token',firebase:'https://oauth2.googleapis.com/token'}
const providerNames=Object.keys(endpoints)
const prefix={github:'GITHUB',supabase:'SUPABASE',firebase:'FIREBASE'}
function credentials(provider,env){
 const name='DEVATLAS_OAUTH_'+prefix[provider]
 const clientId=env(name+'_CLIENT_ID'),clientSecret=env(name+'_CLIENT_SECRET')
 // Explicit opt-in after the owner verifies app permissions and callback registration.
 if(env(name+'_ENABLED')!=='true'||!clientId||!clientSecret||! /^[A-Za-z0-9_.-]{6,200}$/.test(clientId)||clientSecret.length>512)return null
 return {clientId,clientSecret}
}
async function smallJson(body,max){
 if(!body)throw Error('Missing body')
 const reader=body.getReader(),decoder=new TextDecoder();let size=0,text=''
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw Error('Too large')}text+=decoder.decode(value,{stream:true})}return JSON.parse(text+decoder.decode())}finally{reader.releaseLock()}
}
const validGithubRefresh=value=>typeof value==='string'&&/^ghr_[A-Za-z0-9_]{10,512}$/.test(value)
function validGrant(provider,data){
 if(typeof data?.access_token!=='string'||!/^[A-Za-z0-9._~+\/=-]{10,4096}$/.test(data.access_token)||String(data.token_type).toLowerCase()!=='bearer'||!Number.isFinite(data.expires_in)||data.expires_in<1)return false
 const scopes=typeof data.scope==='string'?data.scope.trim().split(/[ ,]+/).filter(Boolean):[]
 if(provider==='github')return /^ghu_[A-Za-z0-9_]{10,512}$/.test(data.access_token)&&scopes.every(s=>s==='offline_access')
 if(provider==='firebase')return /^ya29\./.test(data.access_token)&&scopes.includes(FIREBASE_SCOPE)&&scopes.every(s=>s===FIREBASE_SCOPE)
 // Supabase scoped OAuth can be unavailable for some organizations. Never issue an unscoped/broad management grant.
 return scopes.includes('database:read')&&scopes.includes('projects:read')&&scopes.every(s=>['database:read','projects:read'].includes(s))
}
export function createOAuthHandler({env,fetcher=globalThis.fetch}){
 const cors={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'content-type','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Vary':'Origin','X-Content-Type-Options':'nosniff'}
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}})
 return async request=>{
  // Desktop main process has no Origin; browser only allowed from the hosted app. Origin is not authorization.
  const origin=request.headers.get('Origin')
  if(origin&&origin!==ORIGIN)return reply(403,{error:'origin_not_allowed'})
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
  if(request.method==='GET')return reply(200,{providers:Object.fromEntries(providerNames.map(p=>{
   const config=credentials(p,env)
   const slug=env('DEVATLAS_OAUTH_GITHUB_APP_SLUG')
   return [p,config?{clientId:config.clientId,...(p==='github'&&typeof slug==='string'&&/^[a-z0-9-]{1,80}$/.test(slug)?{installUrl:'https://github.com/apps/'+slug+'/installations/new'}:{})}:null]
  }))})
  if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json'))return reply(405,{error:'method_not_allowed'})
  let input;try{input=await smallJson(request.body,4096)}catch{return reply(400,{error:'invalid_request'})}
  const {provider,code,verifier,rememberDesktop,refreshToken}=input??{}
  const refresh=refreshToken!==undefined
  // Only GitHub has a remembered desktop flow. Origin is not an identity or trust
  // proof: authorization still requires a valid one-use PKCE code or refresh grant.
  const remember=rememberDesktop===true&&provider==='github'&&!origin
  if((rememberDesktop!==undefined&&(!remember||rememberDesktop!==true))||(refresh&&!remember))return reply(403,{error:'desktop_refresh_not_allowed'})
  if(!providerNames.includes(provider)||(!refresh&&(typeof code!=='string'||code.length<4||code.length>2048||!/^[A-Za-z0-9._~+\/=-]+$/.test(code)||typeof verifier!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(verifier)))|| (refresh&&(!validGithubRefresh(refreshToken)||code!==undefined||verifier!==undefined)))return reply(400,{error:'invalid_request'})
  const config=credentials(provider,env);if(!config)return reply(503,{error:'provider_not_configured'})
  const body=refresh?new URLSearchParams({grant_type:'refresh_token',refresh_token:refreshToken}):new URLSearchParams({code,code_verifier:verifier,redirect_uri:CALLBACK,grant_type:'authorization_code'})
  const headers={Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'}
  if(provider==='supabase')headers.Authorization='Basic '+btoa(config.clientId+':'+config.clientSecret)
  else{body.set('client_id',config.clientId);body.set('client_secret',config.clientSecret)}
  try{
   const res=await fetcher(endpoints[provider],{method:'POST',headers,body,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)})
   if(!res.ok){await res.body?.cancel();return reply(res.status>=500||res.status===429?502:403,{error:'authorization_rejected'})}
   const data=await smallJson(res.body,32768)
   if(!validGrant(provider,data))return reply(403,{error:'read_only_grant_required'})
   // The old browser/device session response remains exactly the same.
   if(remember&&validGithubRefresh(data.refresh_token)&&Number.isFinite(data.refresh_token_expires_in)&&data.refresh_token_expires_in>0){
    return reply(200,{provider,accessToken:data.access_token,expiresIn:Math.min(28800,data.expires_in),refreshToken:data.refresh_token,refreshExpiresIn:Math.min(15897600,data.refresh_token_expires_in)})
   }
   // Never replace a rotating refresh token with an incomplete grant.
   if(refresh)return reply(403,{error:'refresh_grant_required'})
   return reply(200,{provider,accessToken:data.access_token,expiresIn:Math.min(900,data.expires_in)})
  }catch{return reply(502,{error:'exchange_failed'})}
 }
}
