// Public endpoints only. Provider client secrets live exclusively in the exchange function.
export const OAUTH_BROKER='https://xakzdffhoysjycqjzmrz.supabase.co/functions/v1/devatlas-oauth'
export const OAUTH_CALLBACK='https://skdevforge.github.io/dev-atlas/oauth-callback.html'
export const FIREBASE_SCOPE='https://www.googleapis.com/auth/firebase.readonly'
export const OAUTH_PROVIDERS=['github','supabase','firebase']
const base64url=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const safe=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value)
export function newOauthVerifier(){return base64url(crypto.getRandomValues(new Uint8Array(32)))}
export async function oauthChallenge(verifier){if(!safe(verifier))throw Error('Invalid verifier.');return base64url(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))}
export function oauthState(nonce,port){
 if(!safe(nonce)||port!==undefined&&(!Number.isInteger(port)||port<1024||port>65535))throw Error('Invalid authorization state.')
 return port===undefined?'web.'+nonce:'desktop.'+nonce+'.'+port
}
export function parseOAuthState(value){
 const m=typeof value==='string'&&/^(web|desktop)\.([A-Za-z0-9_-]{43})(?:\.([0-9]{4,5}))?$/.exec(value)
 if(!m||m[1]==='web'&&m[3]||m[1]==='desktop'&&(!m[3]||Number(m[3])<1024||Number(m[3])>65535))return null
 return {mode:m[1],nonce:m[2],port:m[3]?Number(m[3]):undefined}
}
export function authorizationUrl(provider,clientId,state,challenge){
 const endpoints={github:'https://github.com/login/oauth/authorize',supabase:'https://api.supabase.com/v1/oauth/authorize',firebase:'https://accounts.google.com/o/oauth2/v2/auth'}
 if(!OAUTH_PROVIDERS.includes(provider)||typeof clientId!=='string'||! /^[A-Za-z0-9_.-]{6,200}$/.test(clientId)||!parseOAuthState(state)||!safe(challenge))throw Error('OAuth configuration is invalid.')
 const u=new URL(endpoints[provider])
 for(const [k,v] of Object.entries({client_id:clientId,redirect_uri:OAUTH_CALLBACK,state,response_type:'code',code_challenge:challenge,code_challenge_method:'S256'}))u.searchParams.set(k,v)
 if(provider==='firebase'){u.searchParams.set('scope',FIREBASE_SCOPE);u.searchParams.set('access_type','online');u.searchParams.set('prompt','select_account')}
 return u.href
}
export function validAuthorizationCode(value){return typeof value==='string'&&value.length>=4&&value.length<=2048&&/^[A-Za-z0-9._~+\/=-]+$/.test(value)}
async function brokerJson(method,body,signal,fetcher=globalThis.fetch){
 const response=await fetcher(OAUTH_BROKER,{method,headers:method==='POST'?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,redirect:'error',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})
 if(!response.ok){await response.body?.cancel();const error=Error('OAuth service unavailable or authorization rejected.');error.status=response.status;throw error}
 if(!response.body)throw Error('OAuth service returned no response.')
 const reader=response.body.getReader();let bytes=0,text='';const decoder=new TextDecoder()
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>32768){await reader.cancel();throw Error('OAuth response too large.')}text+=decoder.decode(value,{stream:true})}return JSON.parse(text+decoder.decode())}finally{reader.releaseLock()}
}
export async function getOAuthConfiguration({signal,fetcher}={}){
 const response=await brokerJson('GET',null,signal,fetcher)
 const result={}
 for(const provider of OAUTH_PROVIDERS){const clientId=response?.providers?.[provider]?.clientId;const installUrl=response?.providers?.[provider]?.installUrl;result[provider]=typeof clientId==='string'&&/^[A-Za-z0-9_.-]{6,200}$/.test(clientId)?{clientId,...(provider==='github'&&typeof installUrl==='string'&&/^https:\/\/github\.com\/apps\/[a-z0-9-]{1,80}\/installations\/new$/.test(installUrl)?{installUrl}:{})}:null}
 return result
}
export async function exchangeOAuthCode(provider,code,verifier,{signal,fetcher}={}){
 if(!OAUTH_PROVIDERS.includes(provider)||!validAuthorizationCode(code)||!safe(verifier))throw Error('Invalid authorization response.')
 const result=await brokerJson('POST',{provider,code,verifier},signal,fetcher)
 if(result.provider!==provider||typeof result.accessToken!=='string'||!/^[A-Za-z0-9._~+\/=-]{10,4096}$/.test(result.accessToken)||!Number.isFinite(result.expiresIn)||result.expiresIn<1)throw Error('Invalid OAuth token response.')
 return {accessToken:result.accessToken,expiresIn:Math.min(900,result.expiresIn)}
}

// Desktop main-process only callers request and retain the rotating GitHub grant.
function parseDesktopGrant(result){
 if(result?.provider!=='github'||!/^ghu_[A-Za-z0-9_]{10,512}$/.test(result.accessToken||'')||!Number.isFinite(result.expiresIn)||result.expiresIn<1)throw Error('Invalid GitHub grant.')
 if(result.refreshToken===undefined)return {accessToken:result.accessToken,expiresIn:Math.min(900,result.expiresIn)}
 if(!/^ghr_[A-Za-z0-9_]{10,512}$/.test(result.refreshToken)||!Number.isFinite(result.refreshExpiresIn)||result.refreshExpiresIn<1)throw Error('Invalid GitHub refresh grant.')
 return {accessToken:result.accessToken,expiresIn:Math.min(28800,result.expiresIn),refreshToken:result.refreshToken,refreshExpiresIn:Math.min(15897600,result.refreshExpiresIn)}
}
export async function exchangeRememberedGithub(code,verifier,{signal,fetcher}={}){
 if(!validAuthorizationCode(code)||!safe(verifier))throw Error('Invalid authorization response.')
 return parseDesktopGrant(await brokerJson('POST',{provider:'github',code,verifier,rememberDesktop:true},signal,fetcher))
}
export async function refreshRememberedGithub(refreshToken,{signal,fetcher}={}){
 if(typeof refreshToken!=='string'||!/^ghr_[A-Za-z0-9_]{10,512}$/.test(refreshToken))throw Error('Invalid refresh token.')
 const grant=parseDesktopGrant(await brokerJson('POST',{provider:'github',refreshToken,rememberDesktop:true},signal,fetcher))
 if(!grant.refreshToken)throw Error('The provider did not rotate its refresh grant.')
 return grant
}
