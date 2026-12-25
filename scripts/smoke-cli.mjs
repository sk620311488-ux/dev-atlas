// Smoke-test the actual packaged entry point, with dependencies installed.
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {createServer} from 'node:net'
import assert from 'node:assert/strict'
import {terminalVersion} from '../src/lib/distribution.mjs'
const bin=process.argv[2]
if(!bin)throw new Error('Usage: node scripts/smoke-cli.mjs <packaged-cli-entry>')
assert.equal(execFileSync(process.execPath,[bin,'--version'],{encoding:'utf8'}).trim(),terminalVersion)
const temp=await mkdtemp(path.join(os.tmpdir(),'devatlas-cli-smoke-'))
let web,mcp
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function stop(child){if(child&&child.exitCode===null){child.kill();await once(child,'exit')}}
try{
 await writeFile(path.join(temp,'main.js'),'export function hello(){return 1}')
 const reservation=createServer();await new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve))
 const port=reservation.address().port
 await new Promise(resolve=>reservation.close(resolve))
 web=spawn(process.execPath,[bin,'web','--port',String(port)],{cwd:temp,stdio:['ignore','pipe','pipe']})
 let response
 for(let i=0;i<40;i++){try{response=await fetch('http://127.0.0.1:'+port+'/');break}catch{await delay(100)}}
 assert.ok(response,'Web server did not start.')
 assert.equal(response.status,200);assert.match(await response.text(),/DevAtlas/)
 const gif=await fetch('http://127.0.0.1:'+port+'/demo/devatlas-ui-demo.gif')
 assert.equal(gif.status,200);assert.equal(gif.headers.get('content-type'),'image/gif')
 const poster=await fetch('http://127.0.0.1:'+port+'/demo/devatlas-ui-demo.png')
 assert.equal(poster.status,200);assert.equal(poster.headers.get('content-type'),'image/png')
 await stop(web);web=null
 mcp=spawn(process.execPath,[bin,'mcp',temp],{cwd:temp,stdio:['pipe','pipe','pipe']})
 let buffer='',stderr=''
 const waiters=new Map()
 mcp.stderr.on('data',d=>stderr+=d)
 mcp.stdout.on('data',data=>{buffer+=data;let n;while((n=buffer.indexOf('\n'))>=0){const raw=buffer.slice(0,n);buffer=buffer.slice(n+1);if(!raw.trim())continue;const msg=JSON.parse(raw);waiters.get(msg.id)?.(msg)}})
 function request(id,method,params={}){
  return new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(new Error('MCP timeout '+method+' '+stderr)),10000)
   waiters.set(id,msg=>{clearTimeout(timeout);waiters.delete(id);resolve(msg)})
   mcp.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')
  })
 }
 const ready=await request(1,'initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'package-smoke',version:'1.0'}})
 assert.equal(ready.error,undefined)
 mcp.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n')
 const list=await request(2,'tools/list');assert.equal(list.result.tools.length,27)
 const called=await request(3,'tools/call',{name:'get_repository_summary',arguments:{}})
 assert.notEqual(called.result.isError,true)
 console.log('Packaged CLI smoke passed: version, loopback web, GIF, 27 MCP tools and repository summary.')
}finally{await stop(web);await stop(mcp);await rm(temp,{recursive:true,force:true})}
