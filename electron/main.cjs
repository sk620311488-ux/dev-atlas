const { app, BrowserWindow, shell, protocol, ipcMain } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const { APP_ORIGIN, serveAppAsset } = require('./assetProtocol.cjs')

const smoke = process.argv.includes('--devatlas-smoke-test')
const entry = APP_ORIGIN + '/index.html'
const connections=new Map()
let createConnectionService
function closeConnections(id){connections.get(id)?.close();connections.delete(id)}
function registerConnectionHandlers(){
  const commands={
    'github-status':'status','github-start':'start','github-open':'open',
    'github-repositories':'repositories','github-import':'graph','github-disconnect':'disconnect',
    'backend-read':'backend','backend-cancel':'cancelBackend',
  }
  for(const [channel,method] of Object.entries(commands)){
    ipcMain.handle('connections:'+channel,async(event,data)=>{
      const frame=event.senderFrame
      if(!frame||frame!==event.sender.mainFrame||frame.url!==entry||!connections.has(event.sender.id))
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
  }}))
  window.webContents.once('destroyed',()=>closeConnections(id))
  window.webContents.on('render-process-gone',()=>closeConnections(id))
  window.webContents.on('did-start-navigation',(_event,url,isInPlace,isMainFrame)=>{
    // Reloading revokes the current session and cancels in-flight requests.
    if(isMainFrame&&!isInPlace&&url===entry)connections.get(id)?.close()
  })
  if (!smoke) window.once('ready-to-show', () => window.show())
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== entry) event.preventDefault()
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
  const required = ['Full-stack Atlas', 'Git History', 'Authorized GitHub', 'Backend Access', 'Pre-push Risk']
  const deadline = Date.now() + 20_000
  while (Date.now() < deadline) {
    const state = await window.webContents.executeJavaScript(`({
      buttons: Array.from(document.querySelectorAll('button')).map(button => button.textContent),
      hasCss: Array.from(document.styleSheets).some(sheet => Boolean(sheet.href) && sheet.href.includes('/assets/')),
      storage: (() => { try { localStorage.setItem('__devatlas_smoke__', 'ok'); const good = localStorage.getItem('__devatlas_smoke__') === 'ok'; localStorage.removeItem('__devatlas_smoke__'); return good } catch { return false } })()
    })`)
    if (state.hasCss && state.storage && required.every(name => state.buttons.some(label => label.includes(name)))) {
      const bridge=await window.webContents.executeJavaScript("window.devAtlasConnections.githubStatus()")
      if(bridge?.phase!=='idle')throw new Error('Desktop connection bridge failed')
      for(const [buttonLabel,selector] of [['Authorized GitHub','[aria-label="GitHub connection"]'],['Backend Access','[aria-label="Backend access"]']]){
        const clicked=await window.webContents.executeJavaScript(`(() => { const b=Array.from(document.querySelectorAll('button')).find(el=>el.textContent.includes(${JSON.stringify(buttonLabel)})); if(!b)return false;b.click();return true })()`)
        if(!clicked)throw new Error('Connection navigation missing')
        const until=Date.now()+5000
        let found=false
        while(Date.now()<until){
          if(await window.webContents.executeJavaScript(`Boolean(document.querySelector(${JSON.stringify(selector)}))`)){found=true;break}
          await new Promise(resolve=>setTimeout(resolve,200))
        }
        if(!found)throw new Error('Connection screen did not render')
      }
      // Visit the latest viewer to catch a broken React navigation, not merely a loaded HTML shell.
      const opened = await window.webContents.executeJavaScript(`(() => {
        const button = Array.from(document.querySelectorAll('button')).find(el => el.textContent.includes('Pre-push Risk'));
        if (!button) return false; button.click(); return true
      })()`)
      if (!opened) throw new Error('Pre-push navigation missing')
      const viewDeadline = Date.now() + 5000
      while (Date.now() < viewDeadline) {
        if (await window.webContents.executeJavaScript("Boolean(document.querySelector('[aria-label=\"Pre-push risk advisory\"]'))")) return
        await new Promise(resolve => setTimeout(resolve, 200))
      }
      throw new Error('Pre-push viewer did not render')
    }
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  throw new Error('Renderer assets, storage, or navigation did not initialize')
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
