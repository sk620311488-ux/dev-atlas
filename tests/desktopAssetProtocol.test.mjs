import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import protocol from '../electron/assetProtocol.cjs'
const { resolveAsset, serveAppAsset } = protocol

test('desktop serves only the fixed entry and generated assets', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'devatlas-desktop-assets-'))
  t.after(() => rm(dir,{recursive:true,force:true}))
  await mkdir(path.join(dir,'assets'))
  await writeFile(path.join(dir,'index.html'), '<main>DevAtlas</main>')
  await writeFile(path.join(dir,'assets','index-abc.js'), 'export const loaded = true')
  for (const url of ['devatlas://app/', 'devatlas://app/index.html']) {
    const res = await serveAppAsset({url,method:'GET'},dir)
    assert.equal(res.status,200)
    assert.match(res.headers.get('content-type'),/text\/html/)
    assert.match(await res.text(),/DevAtlas/)
  }
  const js = await serveAppAsset({url:'devatlas://app/assets/index-abc.js',method:'GET'},dir)
  assert.equal(js.status,200)
  assert.match(js.headers.get('content-type'),/text\/javascript/)
  assert.match(await js.text(),/loaded/)
  assert.equal((await serveAppAsset({url:'devatlas://app/assets/index-abc.js',method:'HEAD'},dir)).body,null)
  assert.equal((await serveAppAsset({url:'devatlas://app/assets/missing.js',method:'GET'},dir)).status,404)
  assert.equal((await serveAppAsset({url:'devatlas://app/index.html',method:'POST'},dir)).status,405)
})
test('desktop asset resolver refuses traversal, credentials, other hosts, and arbitrary files', () => {
  const root=path.resolve('dist')
  for(const url of [
    'file:///etc/passwd','https://app/assets/a.js','devatlas://evil/assets/a.js',
    'devatlas://user@app/index.html','devatlas://app:123/index.html',
    'devatlas://app/package.json','devatlas://app/assets/../../package.json',
    'devatlas://app/assets/%2e%2e%2fpackage.json','devatlas://app/assets/C:%5cWindows.js',
    'devatlas://app/assets/a.js?file=secret','devatlas://app/assets/nested/a.js',
  ]) assert.equal(resolveAsset(url,root),null,url)
  assert.equal(resolveAsset('devatlas://app/assets/fullStack.worker-Abc_1.js',root),path.join(root,'assets','fullStack.worker-Abc_1.js'))
})

test('desktop bridge trusts only the application entry including same-document navigation',()=>{
 assert.equal(protocol.isTrustedRendererUrl('devatlas://app/index.html'),true)
 assert.equal(protocol.isTrustedRendererUrl('devatlas://app/index.html#workspace'),true)
 for(const url of ['devatlas://app/assets/app.js','devatlas://evil/index.html','devatlas://user@app/index.html','devatlas://app/index.html?x=1','https://app/index.html','devatlas://app:123/index.html'])
  assert.equal(protocol.isTrustedRendererUrl(url),false,url)
})
