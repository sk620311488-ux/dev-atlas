import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import path from 'node:path'
import {request} from 'node:http'
import os from 'node:os'
import {startLocalWeb} from './localWeb.mjs'
test('terminal web workspace serves only explicit loopback static files',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'devatlas-web-'))
 let server
 try{
  await writeFile(path.join(root,'index.html'),'<h1>DevAtlas</h1>')
  await writeFile(path.join(root,'private.txt'),'not served')
  server=await startLocalWeb({root,port:0})
  assert.equal(server.address().address,'127.0.0.1')
  const url='http://127.0.0.1:'+server.address().port
  const page=await fetch(url);assert.equal(page.status,200);assert.match(await page.text(),/DevAtlas/)
  assert.equal((await fetch(url+'/private.txt')).status,404)
  assert.equal((await fetch(url+'/',{method:'POST'})).status,405)
  const status=await new Promise((resolve,reject)=>{const req=request(url+'/',{headers:{host:'example.invalid'}},res=>{res.resume();resolve(res.statusCode)});req.on('error',reject);req.end()});assert.equal(status,403)
  assert.equal((await fetch(url+'/',{method:'HEAD'})).status,200)
  assert.equal((await fetch(url+'/missing.js')).status,404)
 }finally{
  if(server)await new Promise(resolve=>server.close(resolve))
  await rm(root,{recursive:true,force:true})
 }
})
