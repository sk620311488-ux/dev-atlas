const { app, BrowserWindow, shell, protocol } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const { APP_ORIGIN, serveAppAsset } = require('./assetProtocol.cjs')

const smoke = process.argv.includes('--devatlas-smoke-test')
const entry = APP_ORIGIN + '/index.html'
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
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true },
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
  const required = ['Full-stack Atlas', 'Git History', 'Authorized GitHub', 'Pre-push Risk']
  const deadline = Date.now() + 20_000
  while (Date.now() < deadline) {
    const state = await window.webContents.executeJavaScript(`({
      buttons: Array.from(document.querySelectorAll('button')).map(button => button.textContent),
      hasCss: Array.from(document.styleSheets).some(sheet => Boolean(sheet.href) && sheet.href.includes('/assets/')),
      storage: (() => { try { localStorage.setItem('__devatlas_smoke__', 'ok'); const good = localStorage.getItem('__devatlas_smoke__') === 'ok'; localStorage.removeItem('__devatlas_smoke__'); return good } catch { return false } })()
    })`)
    if (state.hasCss && state.storage && required.every(name => state.buttons.some(label => label.includes(name)))) {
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
