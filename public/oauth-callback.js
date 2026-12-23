'use strict';
// No scripts, images or network beacons other than this same-origin callback.
const params=new URLSearchParams(location.search)
const state=params.get('state'),code=params.get('code'),error=params.has('error')
history.replaceState(null,'',location.pathname)
const match=typeof state==='string'&&/^(web|desktop)\.([A-Za-z0-9_-]{43})(?:\.([0-9]{4,5}))?$/.exec(state)
const validCode=typeof code==='string'&&code.length>=4&&code.length<=2048&&/^[A-Za-z0-9._~+\/=-]+$/.test(code)
const status=document.getElementById('status')
if(!match||(!error&&!validCode)||match[1]==='web'&&match[3]||match[1]==='desktop'&&(!match[3]||Number(match[3])<1024||Number(match[3])>65535)){
 status.textContent='Invalid or expired authorization response. Return to DevAtlas and try again.'
}else if(match[1]==='web'){
 const payload={state,code:error?null:code,error:error?'access_denied':null}
 if(window.opener)window.opener.postMessage(payload,location.origin)
 const channel=new BroadcastChannel('devatlas-oauth-'+match[2]);channel.postMessage(payload);channel.close()
 status.textContent='Return to the DevAtlas tab. You may close this window.'
}else{
 const target=new URL('http://127.0.0.1:'+Number(match[3])+'/devatlas-oauth')
 target.searchParams.set('state',state)
 if(error)target.searchParams.set('error','access_denied')
 else target.searchParams.set('code',code)
 status.textContent='Returning the authorization response to your DevAtlas desktop app…'
 location.replace(target.href)
}
