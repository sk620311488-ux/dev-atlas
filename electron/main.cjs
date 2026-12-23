const { app, BrowserWindow, shell, protocol, ipcMain } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const { APP_ORIGIN, serveAppAsset, isTrustedRendererUrl } = require('./assetProtocol.cjs')

const smoke = process.argv.includes('--devatlas-smoke-test')
const entry = APP_ORIGIN + '/index.html'
const connections=new Map()
let createConnectionService
function closeConnections(id){connections.get(id)?.close();connections.delete(id)}
function registerConnectionHandlers(){
  const commands={
    'github-status':'status','github-start':'start','github-open':'open',
    'github-repositories':'repositories','github-import':'graph','github-disconnect':'disconnect',
    'backend-read':'backend','backend-projects':'backendProjects','backend-cancel':'cancelBackend','oauth-config':'oauthConfig','oauth-authorize':'oauthAuthorize','oauth-cancel':'oauthCancel','oauth-github-discover':'oauthGithubDiscover','oauth-github-import':'oauthGithubImport',
  }
  for(const [channel,method] of Object.entries(commands)){
    ipcMain.handle('connections:'+channel,async(event,data)=>{
      const frame=event.senderFrame
      if(!frame||frame!==event.sender.mainFrame||!isTrustedRendererUrl(frame.url)||!connections.has(event.sender.id))
        throw new Error('Connection request denied.')
      const service=connections.get(event.sender.id)
      return service[method](data)
    })
  }
}
// A standard, secure same-origin scheme supports bundled ES modules, workers,
// and localStorage without exposing file:// or weakening renderer security.
protocol.registerSchemesAsPrivileged([
  { scheme: 'devatlas', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])
if (smoke) {
  // Never open or modify the real workspace during a packaging smoke test.
  app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'devatlas-smoke-')))
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 960,
    minHeight: 680,
    show: false,
    backgroundColor: '#f5f6f8',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, preload:path.join(__dirname,'preload.cjs') },
  })
  const id=window.webContents.id
  connections.set(id,createConnectionService({openVerification:async url=>{
    if(!smoke&&url==='https://github.com/login/device')await shell.openExternal(url)
  },openOAuthExternal:async url=>{
    const target=new URL(url)
    const allowed=['https://github.com/login/oauth/authorize','https://api.supabase.com/v1/oauth/authorize','https://accounts.google.com/o/oauth2/v2/auth']
    if(!allowed.includes(target.origin+target.pathname)||smoke)throw Error('OAuth browser request denied.')
    await shell.openExternal(url)
  }}))
  window.webContents.once('destroyed',()=>closeConnections(id))
  window.webContents.on('render-process-gone',()=>closeConnections(id))
  window.webContents.on('did-start-navigation',(_event,url,isInPlace,isMainFrame)=>{
    // Reloading revokes the current session and cancels in-flight requests.
    if(isMainFrame&&!isInPlace&&isTrustedRendererUrl(url))connections.get(id)?.close()
  })
  if (!smoke) window.once('ready-to-show', () => window.show())
  window.webContents.on('will-navigate', (event, url) => {
    if (!isTrustedRendererUrl(url)) event.preventDefault()
  })
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (!smoke) {
      try {
        const target = new URL(url)
        if (target.protocol === 'https:' || target.protocol === 'http:') {
          void shell.openExternal(target.href).catch(() => {})
        }
      } catch { /* Ignore invalid external destinations. */ }
    }
    return { action: 'deny' }
  })
  return window
}

async function verifyRenderer(window) {
  const required=['Overview','Projects','Code Atlas','Full-stack Atlas','Atlas Graph','Git History','Pre-push Risk','Connections','Knowledge Library','Technology Tracker','Timeline','Storage Health']
  const deadline=Date.now()+20000
  while(Date.now()<deadline){
    const ready=await window.webContents.executeJavaScript(`Boolean(document.querySelector('[data-nav="Overview"]')) && Array.from(document.styleSheets).some(s=>s.href?.includes('/assets/'))`)
    if(ready){
      const storage=await window.webContents.executeJavaScript(`(()=>{localStorage.setItem('__devatlas_smoke__','ok');const good=localStorage.getItem('__devatlas_smoke__')==='ok';localStorage.removeItem('__devatlas_smoke__');return good})()`)
      if(!storage)throw new Error('Desktop browser storage unavailable')
      const bridge=await window.webContents.executeJavaScript(`window.devAtlasConnections.githubStatus()`)
      if(bridge?.phase!=='idle')throw new Error('Desktop connection bridge failed')
      await window.webContents.executeJavaScript(`location.hash='workspace'`)
      if((await window.webContents.executeJavaScript(`window.devAtlasConnections.githubStatus()`))?.phase!=='idle')throw new Error('Desktop hash navigation broke connection bridge')
      for(const id of required){
        const clicked=await window.webContents.executeJavaScript(`(()=>{const b=Array.from(document.querySelectorAll('[data-nav]')).find(el=>el.dataset.nav===${JSON.stringify(id)});if(!b)return false;const more=document.querySelector('.nav-more');if(b.closest('[hidden]')&&more)more.click();b.click();return true})()`)
        if(!clicked)throw new Error('Missing navigation: '+id)
        const until=Date.now()+5000
        let found=false
        while(Date.now()<until){
          if(await window.webContents.executeJavaScript(`document.querySelector('.breadcrumb strong')?.textContent===${JSON.stringify(id)} && document.querySelector('[data-nav][aria-current="page"]')?.dataset.nav===${JSON.stringify(id)} && Boolean(document.querySelector('main h1'))`)){found=true;break}
          await new Promise(resolve=>setTimeout(resolve,100))
        }
        if(!found)throw new Error('Screen did not render: '+id)
      }
      // Verify all three authorization options open the real provider form.
      await window.webContents.executeJavaScript(`document.querySelector('[data-nav="Connections"]').click()`)
      async function waitForSelector(selector){
        const until=Date.now()+5000
        while(Date.now()<until){if(await window.webContents.executeJavaScript(`Boolean(document.querySelector(${JSON.stringify(selector)}))`))return;await new Promise(resolve=>setTimeout(resolve,100))}
        throw new Error('Missing provider UI: '+selector)
      }
      for(const [provider,selector] of [['github','[aria-label="GitHub connection"]'],['supabase','[aria-label="Backend access"]'],['firebase','[aria-label="Backend access"]']]){
        await waitForSelector('[data-provider="'+provider+'"] .provider-authorize')
        await window.webContents.executeJavaScript(`document.querySelector(${JSON.stringify('[data-provider="'+provider+'"] .provider-authorize')}).click()`)
        await waitForSelector(selector)
        await window.webContents.executeJavaScript(`document.querySelector('.provider-heading button').click()`)
      }
      return
    }
    await new Promise(resolve=>setTimeout(resolve,200))
  }
  throw new Error('Renderer assets or navigation did not initialize')
}

function fail(error) {
  console.error('DevAtlas desktop startup failed:', error.message)
  if (smoke) app.exit(1)
}
async function openWindow() {
  const window = createWindow()
  if (smoke) window.webContents.once('render-process-gone', () => app.exit(1))
  await window.loadURL(entry)
  if (smoke) {
    await verifyRenderer(window)
    console.log('DevAtlas packaged renderer smoke test passed.')
    app.exit(0)
  }
}
app.whenReady().then(async () => {
  ;({createConnectionService}=await import('./connectionService.mjs'))
  registerConnectionHandlers()
  protocol.handle('devatlas', request => serveAppAsset(request, path.join(__dirname, '..', 'dist')))
  app.setAppUserModelId('io.devatlas.desktop')
  await openWindow()
  if (!smoke) app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void openWindow().catch(fail)
  })
}).catch(fail)

app.on('window-all-closed', () => {
  if (!smoke && process.platform !== 'darwin') app.quit()
})
