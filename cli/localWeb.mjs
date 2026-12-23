import {createServer} from 'node:http'
import {realpath,stat} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import path from 'node:path'

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.gif':'image/gif','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2'}
export async function startLocalWeb({root,port=4173}){
 if(!Number.isInteger(port)||port<0||port>65535)throw new Error('Invalid port.')
 const directory=await realpath(root)
 const server=createServer(async(req,res)=>{
  const fail=(status)=>{res.writeHead(status,{'Content-Type':'text/plain','X-Content-Type-Options':'nosniff'});res.end('Request not available.')}
  try{
   const assigned=server.address()?.port
   if(!['127.0.0.1:'+assigned,'localhost:'+assigned].includes(req.headers.host))return fail(403)
   if(!['GET','HEAD'].includes(req.method))return fail(405)
   const requestPath=decodeURIComponent((req.url||'/').split('?')[0])
   if(!requestPath.startsWith('/')||requestPath.includes('\\')||requestPath.includes('\0')||requestPath.split('/').some(p=>p==='..'||p==='.'))return fail(400)
   const absolute=await realpath(path.join(directory,requestPath==='/'?'index.html':requestPath.slice(1))).catch(()=>null)
   if(!absolute||!absolute.startsWith(directory+path.sep))return fail(404)
   const type=types[path.extname(absolute)]
   if(!type||!(await stat(absolute)).isFile())return fail(404)
   res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache','Referrer-Policy':'no-referrer'})
   if(req.method==='HEAD')return res.end()
   const stream=createReadStream(absolute)
   stream.on('error',()=>res.destroy())
   stream.pipe(res)
  }catch{if(!res.headersSent)fail(400);else res.destroy()}
 })
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve()})})
 return server
}
