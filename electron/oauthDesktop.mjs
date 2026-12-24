import {createServer} from 'node:http'
import {authorizationUrl,exchangeOAuthCode,exchangeRememberedGithub,getOAuthConfiguration,newOauthVerifier,oauthChallenge,oauthState,validAuthorizationCode} from '../src/lib/intelligence/oauthProtocol.mjs'
export function createDesktopOAuth({openExternal,fetcher=globalThis.fetch,timeoutMs=180000}={}){
 let active=null
 const config=()=>getOAuthConfiguration({fetcher})
 function cancel(){active?.abort();return true}
 async function authorize({provider,consent,remember=false}={}){
  if(consent!==true||!['github','supabase','firebase'].includes(provider)||typeof openExternal!=='function')throw Error('Authorization was not requested.')
  if(active)throw Error('An authorization is already active.')
  const controller=new AbortController();active=controller
  let server,timer
  try{
   const settings=await getOAuthConfiguration({signal:controller.signal,fetcher})
   if(!settings[provider])throw Error('Provider is not configured.')
   const verifier=newOauthVerifier(),nonce=newOauthVerifier()
   let state='',resolveRequest,rejectRequest
   const result=new Promise((resolve,reject)=>{resolveRequest=resolve;rejectRequest=reject})
   // Attach a rejection handler immediately; cancellation can occur before listening completes.
   result.catch(()=>{})
   server=createServer((req,res)=>{
    const finish=(status,message)=>{res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'",'X-Content-Type-Options':'nosniff'});res.end(message)}
    try{
     const port=server.address()?.port
     if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+port||!req.url||req.url.length>4096)return finish(403,'Request denied.')
     const url=new URL(req.url,'http://127.0.0.1:'+port)
     if(url.origin!=='http://127.0.0.1:'+port||url.pathname!=='/devatlas-oauth'||url.searchParams.get('state')!==state||!state||controller.signal.aborted)return finish(400,'Authorization state did not match.')
     const code=url.searchParams.get('code')
     if(url.searchParams.has('error')){state='';finish(200,'Authorization declined. Return to DevAtlas.');rejectRequest(Error('Authorization declined.'));return}
     if(!validAuthorizationCode(code))return finish(400,'Invalid code.')
     state='';finish(200,'Authorization received. Return to DevAtlas and close this tab.');resolveRequest(code)
    }catch{finish(400,'Invalid callback.')}
   })
   controller.signal.addEventListener('abort',()=>rejectRequest(Error('Authorization canceled.')),{once:true})
   await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
   const port=server.address().port;state=oauthState(nonce,port)
   const url=authorizationUrl(provider,settings[provider].clientId,state,await oauthChallenge(verifier))
   if(controller.signal.aborted)throw Error('Authorization canceled.')
   timer=setTimeout(()=>controller.abort(),timeoutMs)
   await openExternal(url)
   const code=await result
   if(controller.signal.aborted)throw Error('Authorization canceled.')
   return await (provider==='github'&&remember===true?exchangeRememberedGithub(code,verifier,{signal:controller.signal,fetcher}):exchangeOAuthCode(provider,code,verifier,{signal:controller.signal,fetcher}))
  }catch{throw Error('Account authorization failed, expired, was declined or canceled.')}
  finally{if(timer)clearTimeout(timer);server?.close();if(active===controller)active=null}
 }
 return Object.freeze({config,authorize,cancel})
}
