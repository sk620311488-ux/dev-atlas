import { createEvidenceRecord } from './contracts.mjs'

export const FULL_STACK_LIMITS = Object.freeze({ files: 5000, fileBytes: 2 * 1024 * 1024, totalBytes: 100 * 1024 * 1024, nodes: 10000, edges: 20000, unresolved: 5000, tokens: 150000, totalTokens: 750000 })
const SOURCE = /\.(?:[cm]?js|jsx|ts|tsx|sql|dart)$/i
const IGNORED = /(?:^|\/)(?:\.[^/]+|node_modules|dist|build|coverage|vendor|target|venv)(?:\/|$)/i
const METHODS = new Set(['get','post','put','patch','delete','head','options','all'])
const IDENT = /^[A-Za-z_$][\w$]*$/
const TABLE = /^[A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)?$/
const EDGE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/
const EDGE_ENTRY = /(?:^|\/)supabase\/functions\/([A-Za-z0-9][A-Za-z0-9_-]{0,79})\/index\.(?:[cm]?js|ts)$/i
const ROUTE = /^\/(?!\/)[\w/:.-]{0,250}$/
export function isFullStackSourcePath(path) {
  return typeof path === 'string' && path.length <= 1024 && !path.startsWith('/') && !/^[A-Za-z]:/.test(path) && !path.includes('\\') && !path.split('/').some(p => p === '..' || p === '.') && !IGNORED.test(path) && SOURCE.test(path)
}

// Small lexical scanner, not a compiler. Quoted strings and comments are kept
// separate from code. Template interpolation and regex literals are opaque.
function tokenize(source, sql) {
  const tokens = []
  const pattern = /\s+|\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\r\n]*|--[^\r\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|[A-Za-z_$][\w$]*|=>|[^\s]/gy
  let line = 1
  let m
  while ((m = pattern.exec(source))) {
    let raw = m[0]
    const startLine = line
    if (!sql && raw.startsWith('--')) { raw='--';pattern.lastIndex=m.index+2 }
    if (sql && raw.startsWith('$')) {
      const dollar=/\$(?:[A-Za-z_]\w*)?\$/y
      dollar.lastIndex=m.index
      const delimiter=dollar.exec(source)?.[0]
      if(delimiter) {
        const end=source.indexOf(delimiter,m.index+delimiter.length)
        const stop=end<0?source.length:end+delimiter.length
        line+=(source.slice(m.index,stop).match(/\n/g)||[]).length
        pattern.lastIndex=stop
        continue
      }
    }
    if (!sql && raw === '/' && (!tokens.length || ['=','(','[',',',':','return','=>','!',';','{'].includes(tokens.at(-1).v))) {
      const regex = /\/(?:\\[^\r\n]|\[(?:\\[^\r\n]|[^\]\\\r\n])*\]|[^/\\\r\n])+\/[a-z]*/y
      regex.lastIndex = m.index
      const match = regex.exec(source)
      if (match) { raw = match[0]; pattern.lastIndex = regex.lastIndex }
    }
    line += (raw.match(/\n/g) || []).length
    if (/^\s|^\/\*|^\/\//.test(raw)||(sql&&raw.startsWith('--'))) continue
    const quote = ['"', "'", '`'].includes(raw[0])
    const literal = quote && raw.length >= 2 && raw.endsWith(raw[0]) && !raw.includes('\\') && !raw.includes('${') && raw.length <= 512
    tokens.push({ v: quote || raw.length > 512 ? '' : raw, literal: literal ? raw.slice(1,-1) : null, quote:quote?raw[0]:null, offset: m.index, line: startLine })
    if (tokens.length >= FULL_STACK_LIMITS.tokens) return {tokens, truncated:true}
  }
  return {tokens,truncated:false}
}
function pairs(tokens) {
  const stack = [], output = new Map()
  const close = { ')':'(', ']':'[', '}':'{' }
  for (let i=0;i<tokens.length;i++) {
    const v=tokens[i].v
    if (['(','[','{'].includes(v)) stack.push(i)
    else if (Object.hasOwn(close,v)) {
      const start=stack.pop()
      if (start !== undefined && tokens[start].v===close[v]) output.set(start,i)
    }
  }
  return output
}
function functionDeclarations(tokens, ends, path) {
  const declarations=[]
  const v=i=>tokens[i]?.v
  for(let i=0;i<tokens.length;i++) {
    if(v(i)!=='function'||!IDENT.test(v(i+1)||'')||v(i+2)!=='(') continue
    const end=ends.get(i+2)
    if(end===undefined||v(end+1)!=='{'||!ends.has(end+1)) continue
    // Deliberately only simple named declarations with block bodies.
    declarations.push({name:v(i+1),path,token:tokens[i],start:end+2,end:ends.get(end+1),exported:v(i-1)==='export'||(v(i-1)==='async'&&v(i-2)==='export'),id:'function:'+path+':'+tokens[i].offset})
  }
  return declarations
}
function cleanRoute(value) {
  if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//'))return null
  const part=value.split(/[?#]/,1)[0].replace(/\/$/,'')||'/'
  return ROUTE.test(part)?part:null
}
export function analyzeFullStackArchitecture(inputFiles) {
  if(!Array.isArray(inputFiles))throw new TypeError('inputFiles must be an array.')
  if(inputFiles.length>FULL_STACK_LIMITS.files)throw new RangeError('Repository exceeds the full-stack analysis file limit.')
  const files=[], seen=new Set()
  let bytes=0, tokenCount=0, skipped=0, truncated=false
  for(const item of inputFiles) {
    const path=typeof item?.path==='string'?item.path.replace(/\\/g,'/'):null
    if(!isFullStackSourcePath(path)||typeof item.content!=='string'||seen.has(path)){skipped++;continue}
    const size=new TextEncoder().encode(item.content).length
    if(size>FULL_STACK_LIMITS.fileBytes){skipped++;continue}
    bytes+=size
    if(bytes>FULL_STACK_LIMITS.totalBytes)throw new RangeError('Repository exceeds the full-stack analysis source limit.')
    seen.add(path)
    const sql=/\.sql$/i.test(path)
    if(tokenCount>=FULL_STACK_LIMITS.totalTokens){skipped++;truncated=true;continue}
    const scan=tokenize(item.content,sql)
    if(scan.truncated||tokenCount+scan.tokens.length>FULL_STACK_LIMITS.totalTokens){skipped++;truncated=true;continue}
    tokenCount+=scan.tokens.length
    files.push({path,sql,dart:/\.dart$/i.test(path),tokens:scan.tokens})
  }
  const nodes=[], edges=[], unresolved=[], nodeIds=new Set(), edgeIds=new Set(), routes=new Map(), tables=new Map(), handlers=new Set(), edgeFunctions=new Map(), coveredOperations=new Set()
  const evidence=(path,token,status)=>createEvidenceRecord({path,lineStart:token.line,status})
  function addNode(id,type,label,path,token,status='inferred') {
    if(nodeIds.has(id))return id
    if(nodes.length>=FULL_STACK_LIMITS.nodes){truncated=true;return null}
    nodes.push({id,type,label,evidence:evidence(path,token,status)})
    nodeIds.add(id);return id
  }
  function link(from,to,type,path,token,detail) {
    if(!from||!to||!nodeIds.has(from)||!nodeIds.has(to))return
    const id=type+':'+from+':'+to+':'+token.offset
    if(edgeIds.has(id))return
    if(edges.length>=FULL_STACK_LIMITS.edges){truncated=true;return}
    edgeIds.add(id)
    edges.push({id,from,to,type,status:'inferred',detail,evidence:evidence(path,token,'inferred')})
  }
  function unknown(kind,path,token,target,reason) {
    if(unresolved.length>=FULL_STACK_LIMITS.unresolved){truncated=true;return}
    unresolved.push({kind,path,line:token.line,target,reason})
  }
  const byPath=new Map(files.map(file=>[file.path,file]))
  for(const file of files.filter(file=>!file.sql)) {
    file.ends=pairs(file.tokens)
    file.functions=functionDeclarations(file.tokens,file.ends,file.path)
    file.byName=new Map()
    for(const fn of file.functions){const list=file.byName.get(fn.name)||[];list.push(fn);file.byName.set(fn.name,list)}
    file.imports=new Map()
  }
  for(const file of files.filter(file=>!file.sql)) {
    const {tokens,path}=file
    const v=i=>tokens[i]?.v
    for(let i=0;i<tokens.length;i++) {
      if(v(i)!=='import'||v(i+1)!=='{')continue
      const end=file.ends.get(i+1)
      if(end===undefined||v(end+1)!=='from')continue
      const spec=tokens[end+2]?.literal
      if(!spec?.startsWith('.'))continue
      const parts=path.split('/').slice(0,-1)
      let valid=true
      for(const part of spec.split('/')) {
        if(part==='.'||!part)continue
        if(part==='..'){if(!parts.length){valid=false;break}parts.pop()}else parts.push(part)
      }
      if(!valid)continue
      const base=parts.join('/')
      const candidates=[base,...['.js','.jsx','.mjs','.cjs','.ts','.tsx','/index.js','/index.ts'].map(ext=>base+ext)].filter(p=>byPath.has(p))
      if(candidates.length!==1)continue
      const target=byPath.get(candidates[0])
      for(let k=i+2;k<end;) {
        const name=v(k++)
        if(!IDENT.test(name||''))break
        const alias=v(k)==='as'?(k++,v(k++)):name
        if(!IDENT.test(alias||'')||k<end&&v(k)!==',')break
        const exported=target.byName?.get(name)?.filter(fn=>fn.exported)||[]
        const list=file.imports.get(alias)||[]
        list.push(...exported);file.imports.set(alias,list)
        k++
      }
    }
  }
  function candidatesFor(file,name){return [...(file.byName.get(name)||[]),...(file.imports.get(name)||[])]}
  const queue=[], bareTables=new Map()
  const operationKey=(path,token)=>path+':'+token.offset
  function tableMatches(name){
    if(!TABLE.test(name||''))return []
    // A bare name can refer to a qualified declaration only if there is one
    // candidate across all schemas. Never assume a runtime search_path.
    if(name.includes('.'))return tables.get(name)||[]
    return bareTables.get(name)||[]
  }
  function dataOperation(file,i,owner){
    const {tokens,path}=file, v=k=>tokens[k]?.v
    if(!['db','supabase','client'].includes(v(i))||v(i-1)==='.'||v(i+1)!=='.')return
    const token=tokens[i], key=operationKey(path,token)
    if(coveredOperations.has(key))return
    // A fixed SDK invocation only; do not resolve dynamically constructed names.
    if(v(i+2)==='functions'&&v(i+3)==='.'&&v(i+4)==='invoke'&&v(i+5)==='('){
      coveredOperations.add(key)
      const name=tokens[i+6]?.literal
      if(!EDGE_NAME.test(name||'')||![')',','].includes(v(i+7))){unknown('edge-function-call',path,token,'dynamic function','Function name is not a supported literal.');return}
      const from=owner||addNode('edge-client:'+path+':'+token.offset,'edge-function-call',name,path,token)
      const found=edgeFunctions.get(name)||[]
      if(found.length===1)link(from,found[0],'invokes-edge-function',path,token,'Literal SDK name matches a single local Supabase function entry; deployment is not proven.')
      else unknown('edge-function-match',path,token,name,found.length?'Multiple local function entries match.':'No local Supabase function entry matches.')
      return
    }
    if(!['from','query'].includes(v(i+2))||v(i+3)!=='(')return
    coveredOperations.add(key)
    let name=tokens[i+4]?.literal, operation=v(i+2)==='from'?'table reference':'SQL query'
    if(v(i+2)==='query'){
      // Recognize a single static table target, not SQL text, parameters or
      // dynamic expressions. Joins/subqueries/CTEs/multiple statements remain unknown.
      const literal=name
      const match=typeof literal==='string'&&!/\b(?:join|union|with|select\s+.*select)\b/i.test(literal)&&!/[;'"\x60]|--|\/\*/.test(literal)?
        literal.match(/^\s*(?:select\s+[^()]+?\s+from\s+|insert\s+into\s+|update\s+|delete\s+from\s+)([A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)?)(?=\s|\(|$)/i):null
      name=match?.[1]
    }
    if(!TABLE.test(name||'')||!(v(i+2)==='from'?v(i+5)===')':[')',','].includes(v(i+5)))){unknown('database-reference',path,token,'dynamic table','Table or query is dynamic or unsupported.');return}
    const from=owner||addNode('data-client:'+path+':'+token.offset,'database-client-call',name,path,token)
    const found=tableMatches(name)
    if(found.length===1)link(from,found[0],'references-data',path,token,'Literal '+operation+' matches one SQL table declaration; database binding is not proven.')
    else unknown('database-reference',path,token,name,'SQL table is missing, dynamic, or ambiguous.')
  }
  // Supabase's conventional function directory provides a candidate, never a
  // claim that a function is deployed or that a named handler actually runs.
  for(const file of files){
    const name=EDGE_ENTRY.exec(file.path)?.[1]
    if(!name||!file.tokens.length)continue
    const id=addNode('edge-function:'+file.path,'edge-function',name,file.path,file.tokens[0])
    if(!id)continue
    const names=edgeFunctions.get(name)||[];names.push(id);edgeFunctions.set(name,names)
    const v=i=>file.tokens[i]?.v
    let found=false
    for(let i=0;i<file.tokens.length;i++){
      const opening=v(i)==='Deno'&&v(i+1)==='.'&&v(i+2)==='serve'&&v(i+3)==='('?i+3:v(i)==='serve'&&v(i-1)!=='.'&&v(i-1)!=='function'&&v(i+1)==='('?i+1:null
      if(opening===null)continue
      const end=file.ends.get(opening)
      if(end===undefined)continue
      const handler=candidatesFor(file,v(opening+1))
      if(handler.length===1&&v(opening+2)===')'){
        const fn=handler[0];handlers.add(fn.id);queue.push(fn)
        const target=addNode(fn.id,'backend-handler',fn.name,fn.path,fn.token)
        link(id,target,'edge-handles',file.path,file.tokens[i],'Single named entry handler candidate.');found=true;continue
      }
      let k=opening+1
      if(v(k)==='async')k++
      if(v(k)==='('&&file.ends.has(k))k=file.ends.get(k)+1
      else if(IDENT.test(v(k)||''))k++
      if(v(k)==='=>'&&v(k+1)==='{'&&file.ends.has(k+1)&&file.ends.get(k+1)===end-1){
        const block=file.ends.get(k+1)
        const inlineId=addNode('edge-handler:'+file.path+':'+file.tokens[k].offset,'backend-handler',name+' handler',file.path,file.tokens[k])
        if(inlineId){queue.push({id:inlineId,path:file.path,start:k+2,end:block});link(id,inlineId,'edge-handles',file.path,file.tokens[i],'Literal block-bodied edge handler candidate.');found=true}
      }
    }
    if(!found)unknown('edge-handler',file.path,file.tokens[0],name,'No supported literal serve handler matched.')
  }
  for(const file of files) {
    const {path,tokens,sql}=file
    const v=i=>tokens[i]?.v
    if(sql) {
      for(let i=0;i<tokens.length;i++) {
        if(v(i)?.toUpperCase()!=='CREATE'||v(i+1)?.toUpperCase()!=='TABLE')continue
        let k=i+2
        if(v(k)?.toUpperCase()==='IF'&&v(k+1)?.toUpperCase()==='NOT'&&v(k+2)?.toUpperCase()==='EXISTS')k+=3
        const identifier=index=>v(index)||(tokens[index]?.quote==='"'||tokens[index]?.quote==='`'?tokens[index]?.literal:null)
        let name=identifier(k)
        if(v(k+1)==='.')name+='.'+(identifier(k+2)||'')
        if(!TABLE.test(name||''))continue
        const id=addNode('table:'+path+':'+tokens[i].offset,'database-object',name,path,tokens[i],'verified')
        if(id){const list=tables.get(name)||[];list.push(id);tables.set(name,list)}
      }
      continue
    }
    if(file.dart)continue
    for(let i=0;i<tokens.length;i++) {
      if(!['app','router','server'].includes(v(i))||v(i+1)!=='.'||!METHODS.has(v(i+2))||v(i+3)!=='(')continue
      const method=v(i+2).toUpperCase(), route=cleanRoute(tokens[i+4]?.literal)
      if(!route||v(i+5)!==','){unknown('backend-route',path,tokens[i],method,'Route is dynamic or unsupported.');continue}
      const id=addNode('route:'+path+':'+tokens[i].offset,'backend-route',method+' '+route,path,tokens[i])
      if(!id)continue
      const key=method+' '+route
      const candidates=routes.get(key)||[];candidates.push(id);routes.set(key,candidates)
      const handler=candidatesFor(file,v(i+6))
      if(handler?.length===1&&v(i+7)===')') {
        handlers.add(handler[0].id)
        queue.push(handler[0])
        const target=addNode(handler[0].id,'backend-handler',handler[0].name,handler[0].path,handler[0].token)
        link(id,target,'route-handles',path,tokens[i],'Single named handler candidate from local declarations or explicit relative import.')
      }else unknown('route-handler',path,tokens[i],method+' '+route,'Handler is unresolved, inline, ambiguous, or has middleware.')
    }
  }
  for(const [name,ids] of tables){const bare=name.split('.').at(-1),list=bareTables.get(bare)||[];list.push(...ids);bareTables.set(bare,list)}
  // Trace named declarations reachable from an indexed route handler.
  const visited=new Set(), enqueued=new Set(queue.map(fn=>fn.id))
  for(let n=0;n<queue.length;n++) {
    const fn=queue[n]
    if(visited.has(fn.id))continue
    visited.add(fn.id)
    const file=byPath.get(fn.path),{path,tokens}=file
    const v=i=>tokens[i]?.v
    for(let i=fn.start;i<fn.end;i++) {
      if(v(i)==='function') {
        const nested=file.functions.find(other=>other.token.offset===tokens[i].offset)
        if(nested){i=nested.end;continue}
      }
      if(v(i+1)==='('&&v(i-1)!=='.'&&v(i-1)!=='function') {
        const candidates=candidatesFor(file,v(i))
        if(candidates.length===1) {
          const callee=candidates[0]
          const id=addNode(callee.id,handlers.has(callee.id)?'backend-handler':'backend-service',callee.name,callee.path,callee.token)
          link(fn.id,id,'calls-service',path,tokens[i],'Direct named function candidate; scope is not compiler-resolved.')
          if(id&&!enqueued.has(id)){enqueued.add(id);queue.push(callee)}
        } else if(candidates.length>1)unknown('service-call',path,tokens[i],v(i),'Multiple named declarations match.')
      }
      dataOperation(file,i,fn.id)
    }
  }
  for(const file of files) {
    if(file.sql)continue
    const {path,tokens}=file
    const v=i=>tokens[i]?.v
    for(let i=0;i<tokens.length;i++) {
      dataOperation(file,i,null)
      if(file.dart)continue
      let method,url,after
      if(v(i)==='fetch'&&v(i+1)==='('&&v(i-1)!=='.'&&v(i-1)!=='function') {
        method='GET';url=tokens[i+2]?.literal;after=i+3
        if(v(after)!==')') {
          method=null
          if(v(after)===','&&v(after+1)==='{') {
            const k=after+2
            // Only accept a complete single-property literal: spreads, duplicate
            // keys, computed properties and getters could override the method.
            const end=file.ends.get(after+1)
            if(v(k)==='method'&&v(k+1)===':'&&METHODS.has(tokens[k+2]?.literal?.toLowerCase()) &&
              (end===k+3 || (end===k+4 && v(k+3)===',')) && v(end+1)===')') {
              method=tokens[k+2].literal.toUpperCase()
            }
          }
        }
      } else if(v(i)==='axios'&&v(i+1)==='.'&&METHODS.has(v(i+2))&&v(i+3)==='(') {
        method=v(i+2).toUpperCase();url=tokens[i+4]?.literal;after=i+5
        if(![',',')'].includes(v(after)))url=null
      } else continue
      const route=cleanRoute(url)
      if(!route||!method){unknown('api-call',path,tokens[i],'dynamic or external request','URL or method is not a supported root-relative literal.');continue}
      const id=addNode('client:'+path+':'+tokens[i].offset,'api-client-call',method+' '+route,path,tokens[i])
      const candidates=[...(routes.get(method+' '+route)||[]),...(method==='ALL'?[]:routes.get('ALL '+route)||[])]
      if(candidates.length===1)link(id,candidates[0],'client-requests-route',path,tokens[i],'Literal method/path matches one indexed route; router mount and runtime behavior are not proven.')
      else unknown('api-route-match',path,tokens[i],method+' '+route,candidates.length?'Multiple backend routes match; relationship is ambiguous.':'No exact matching statically indexed backend route was found.')
    }
  }
  return {
    schemaVersion:1,kind:'full-stack-architecture',generatedAt:new Date().toISOString(),nodes,edges,unresolved,
    summary:{sourceFiles:files.length,skippedFiles:skipped,nodes:nodes.length,edges:edges.length,unresolved:unresolved.length,routes:nodes.filter(n=>n.type==='backend-route').length,databaseObjects:nodes.filter(n=>n.type==='database-object').length,truncated},
    limitations:['Heuristic lexical analysis of JavaScript/TypeScript Express-style declarations, literal fetch/axios calls, named function calls and explicit relative imports, literal Supabase Edge Function invocations/entry conventions, simple literal SQL query calls and SQL CREATE TABLE declarations. Dart is limited to literal SDK table/function references.','Edges are inferred, never runtime proof. Route mounting, aliasing, unsupported imports, typed or general arrow-function bodies, JSX/regex/template syntax and dynamic paths can be missed or misclassified.','Literal .from() references do not identify a live database or prove a query was executed.','Non-supported languages, ignored/oversized files and capped results are not analyzed.'],
  }
}
