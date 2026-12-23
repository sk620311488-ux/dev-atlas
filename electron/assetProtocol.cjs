const path = require('node:path')
const { readFile } = require('node:fs/promises')

const APP_ORIGIN = 'devatlas://app'
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
}

// Serve only the application entrypoint and Vite-generated static assets.
// No arbitrary filesystem paths, directory indexes, or source files.
function resolveAsset(url, distRoot) {
  let parsed
  try { parsed = new URL(url) } catch { return null }
  if (parsed.protocol !== 'devatlas:' || parsed.host !== 'app' ||
      parsed.username || parsed.password || parsed.search || parsed.hash) return null
  const pathname = parsed.pathname
  if (pathname === '/' || pathname === '/index.html') return path.join(distRoot, 'index.html')
  if (!/^\/assets\/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:js|css|json|svg|png|jpg|webp|woff2|wasm)$/.test(pathname)) return null
  // The allowlist leaves only one literal filename under assets/.
  return path.join(distRoot, 'assets', pathname.slice('/assets/'.length))
}

async function serveAppAsset(request, distRoot) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
  }
  const file = resolveAsset(request.url, distRoot)
  if (!file) return new Response(null, { status: 404 })
  try {
    const bytes = await readFile(file)
    const headers = {
      'Content-Type': CONTENT_TYPES[path.extname(file)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
    }
    return new Response(request.method === 'HEAD' ? null : new Uint8Array(bytes), { status: 200, headers })
  } catch {
    return new Response(null, { status: 404 })
  }
}

// IPC accepts only the packaged top-level entry, including same-document
// hash navigation. Never permit a different path, query, credentials or host.
function isTrustedRendererUrl(url){
 try{const parsed=new URL(url);return parsed.protocol==='devatlas:'&&parsed.host==='app'&&parsed.pathname==='/index.html'&&!parsed.search&&!parsed.username&&!parsed.password}catch{return false}
}
module.exports = { APP_ORIGIN, resolveAsset, serveAppAsset, isTrustedRendererUrl }
