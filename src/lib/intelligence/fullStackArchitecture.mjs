const MAX_SOURCE_FILES = 5000
const MAX_SOURCE_BYTES = 100 * 1024 * 1024
const MAX_GRAPH_NODES = 10000
const MAX_GRAPH_EDGES = 20000
const SOURCE_EXTENSIONS = new Set(['.js','.jsx','.mjs','.cjs','.ts','.tsx','.py','.dart','.java','.go','.rs','.sql'])

function lineAt(source, offset) { return source.slice(0, offset).split('\n').length }
function extension(path) { return path.slice(path.lastIndexOf('.')).toLowerCase() }
function safePath(path) {
  const value = String(path ?? '').replace(/\\/g, '/')
  return value && !value.startsWith('/') && !/^[A-Za-z]:/.test(value) && !value.split('/').includes('..') ? value.replace(/^\.\//,'') : null
}
function node(id, type, label, path, line, status='verified') {
  return { id, type, label, evidence: { path, lineStart: line, lineEnd: line, status, method: 'static-analysis' } }
}
function edge(id, from, to, type, path, line, status='verified', detail='') {
  return { id, from, to, type, status, detail, evidence: { path, lineStart: line, lineEnd: line, status, method: 'static-analysis' } }
}
function routeMatches(source, path) {
  const results=[]
  const patterns=[
    /\b(?:app|router|server)\s*\.\s*(get|post|put|patch|delete|all)\s*\(\s*['"`]([^'"`]+)['"`]\s*,\s*([A-Za-z_$][\w$]*)/gi,
    /\b(?:app|router)\s*\.\s*route\s*\(\s*['"`]([^'"`]+)['"`]\s*\)\s*\.\s*(get|post|put|patch|delete)\s*\(\s*([A-Za-z_$][\w$]*)/gi,
  ]
  for(let p=0;p<patterns.length;p++) for(const m of source.matchAll(patterns[p])) {
    const method=p===0?m[1].toUpperCase():m[2].toUpperCase()
    const route=p===0?m[2]:m[1]
    const handler=p===0?m[3]:m[3]
    results.push({method,route,handler,line:lineAt(source,m.index),path})
  }
  return results
}
function apiCalls(source,path) {
 const out=[]
 const patterns=[
  /\bfetch\s*\(\s*['"`]([^'"`]+)['"`]/g,
  /\b(?:axios\s*\.\s*(get|post|put|patch|delete)|axios\s*\(\s*\{[^}]*?method\s*:\s*['"`](get|post|put|patch|delete)['"`][^}]*?url\s*:\s*['"`]([^'"`]+))/gi,
 ]
 for(const m of source.matchAll(patterns[0])) out.push({method:'GET/declared-at-runtime',url:m[1],line:lineAt(source,m.index),path})
 for(const m of source.matchAll(patterns[1])) out.push({method:(m[1]||m[2]||'request').toUpperCase(),url:m[3]||m[2]||'',line:lineAt(source,m.index),path})
 return out
}
function resolveUrl(url,basePath) {
 if(!url || !url.startsWith('/')) return null
 const clean=url.split('?')[0].split('#')[0].replace(/\/$/,'')||'/'
 return clean
}
export function analyzeFullStackArchitecture(inputFiles, options={}) {
 if(!Array.isArray(inputFiles)) throw new TypeError('inputFiles must be an array.')
 if(inputFiles.length>MAX_SOURCE_FILES) throw new RangeError('Repository exceeds the full-stack analysis file limit.')
 let totalBytes=0
 const files=[]
 for(const item of inputFiles){
  const path=safePath(item?.path)
  if(!path || !SOURCE_EXTENSIONS.has(extension(path)) || typeof item.content!=='string') continue
  const bytes=typeof TextEncoder!=='undefined'?new TextEncoder().encode(item.content).length:item.content.length
  if(bytes>2*1024*1024) continue
  totalBytes+=bytes
  if(totalBytes>MAX_SOURCE_BYTES) throw new RangeError('Repository exceeds the full-stack analysis source limit.')
  files.push({path,content:item.content})
 }
 const nodes=[],edges=[],unresolved=[]
 const addNode=n=>{if(nodes.length<MAX_GRAPH_NODES && !nodes.some(x=>x.id===n.id))nodes.push(n)}
 const addEdge=e=>{if(edges.length<MAX_GRAPH_EDGES)edges.push(e)}
 const routes=[]
 for(const file of files) {
  for(const r of routeMatches(file.content,file.path)) {
   const id='route:'+r.method+':'+r.route
   addNode(node(id,'backend-route',r.method+' '+r.route,r.path,r.line))
   const handlerId='handler:'+r.path+':'+r.handler
   addNode(node(handlerId,'backend-handler',r.handler,r.path,r.line))
   addEdge(edge('handles:'+id+':'+handlerId,id,handlerId,'route-handles',r.path,r.line))
   routes.push({...r,id,handlerId})
  }
 }
 for(const file of files) for(const call of apiCalls(file.content,file.path)) {
  const normalized=resolveUrl(call.url)
  if(!normalized) { unresolved.push({kind:'api-call',path:file.path,line:call.line,target:call.url,reason:'URL is external, dynamic, or not a root-relative literal.'});continue }
  const matches=routes.filter(r=>r.route.replace(/:[\w]+/g,':param')===normalized.replace(/:[\w]+/g,':param') && (call.method==='GET/DECLARED-AT-RUNTIME'||r.method===call.method||call.method==='REQUEST'))
  const id='client:'+file.path+':'+call.line
  addNode(node(id,'api-client-call',call.method+' '+normalized,file.path,call.line))
  if(matches.length===1) addEdge(edge('requests:'+id+':'+matches[0].id,id,matches[0].id,'client-requests-route',file.path,call.line,'verified','Literal root-relative URL matches one statically indexed backend route.'))
  else unresolved.push({kind:'api-route-match',path:file.path,line:call.line,target:normalized,reason:matches.length?'Multiple backend routes match; relationship is ambiguous.':'No matching statically indexed backend route was found.'})
 }
 const schemaObjects=[]
 for(const file of files){
  const patterns=[/\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["'`]?([\w.]+)["'`]?/gi,/\b(?:model|schema)\s*\.\s*(?:define|create)\s*\(\s*['"`]([^'"`]+)['"`]/gi]
  for(const pattern of patterns) for(const m of file.content.matchAll(pattern)){
   const id='data-object:'+m[1]
   addNode(node(id,'database-object',m[1],file.path,lineAt(file.content,m.index)))
   schemaObjects.push({id,name:m[1],path:file.path,line:lineAt(file.content,m.index)})
  }
 }
 return Object.freeze({
  schemaVersion:1,
  kind:'full-stack-architecture',
  generatedAt:new Date().toISOString(),
  nodes:Object.freeze(nodes),
  edges:Object.freeze(edges),
  unresolved:Object.freeze(unresolved),
  summary:Object.freeze({sourceFiles:files.length,nodes:nodes.length,edges:edges.length,unresolved:unresolved.length,routes:routes.length,databaseObjects:schemaObjects.length}),
  limitations:Object.freeze(['First vertical slice currently detects literal root-relative fetch/axios calls and Express-style route declarations in JavaScript/TypeScript.','Handler-to-service and service-to-database call resolution is not yet implemented.','Database object discovery does not prove that a backend handler queries a discovered table.','Dynamic URLs, router composition, middleware chains, dependency injection, ORM indirection and runtime-generated routes may remain unresolved.','Static analysis is not runtime proof.']),
 })
}
