const SITE_ORIGIN = 'https://skdevforge.github.io'
const cors = {
  'Access-Control-Allow-Origin': SITE_ORIGIN,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Max-Age': '600',
  'Cache-Control': 'no-store',
  'Vary': 'Origin',
}
const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), {
  status, headers: {...cors, 'Content-Type':'application/json; charset=utf-8'},
})

async function readSmallJson(request: Request) {
  if(!request.body)throw Error('missing body')
  const reader=request.body.getReader()
  let size=0,text=''
  const decoder=new TextDecoder()
  try{
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      size+=value.byteLength
      if(size>2048){await reader.cancel();throw Error('large body')}
      text+=decoder.decode(value,{stream:true})
    }
    return JSON.parse(text+decoder.decode())
  }finally{reader.releaseLock()}
}

function validEmail(email: unknown): email is string {
  if(typeof email!=='string'||email.length>254||/[<>"(),;:\[\]\\]/.test(email)||email.split('@').length!==2)return false
  const [local,domain]=email.split('@')
  return local.length>0&&local.length<=64&&!local.startsWith('.')&&!local.endsWith('.')&&!local.includes('..')
    && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)
    && domain.includes('.')&&domain.split('.').every(label=>/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label))
}

Deno.serve(async (request: Request) => {
  if(request.headers.get('Origin')!==SITE_ORIGIN)return reply(403,{accepted:false})
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
  if(request.method!=='POST')return reply(405,{accepted:false})
  if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return reply(415,{accepted:false})
  // Gateway verifies the legacy public anon JWT. Origin is a browser CORS
  // restriction, not authentication; the DB rate cap and dedup bound abuse.
  let body
  try{body=await readSmallJson(request)}catch{return reply(400,{accepted:false})}
  if(!body||typeof body!=='object'||body.consent!==true||body.website!==''||!validEmail(body.email))return reply(400,{accepted:false})
  const url=Deno.env.get('SUPABASE_URL')
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if(!url||!key)return reply(503,{accepted:false})
  try{
    const result=await fetch(url+'/rest/v1/rpc/devatlas_waitlist_join',{
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+key,'apikey':key},
      body:JSON.stringify({p_email:body.email,p_consent:true}),
      signal:AbortSignal.timeout(10000),redirect:'error',
    })
    if(!result.ok)return reply(503,{accepted:false})
    const accepted=await result.json()
    return accepted===true?reply(200,{accepted:true}):reply(429,{accepted:false})
  }catch{return reply(503,{accepted:false})}
})
