const EXTENSIONS = new Map([
  ['.dart', 'dart'], ['.py', 'python'], ['.js', 'javascript'], ['.jsx', 'javascript'],
  ['.mjs', 'javascript'], ['.cjs', 'javascript'], ['.ts', 'typescript'], ['.tsx', 'typescript'],
  ['.java', 'java'], ['.go', 'go'], ['.rs', 'rust'],
])
const IDENT = '[A-Za-z_$][\\w$]*'
export function languageForPath(filePath) {
  return EXTENSIONS.get(filePath.slice(filePath.lastIndexOf('.')).toLowerCase()) ?? null
}
function lineAt(source, offset) { return source.slice(0, offset).split(/\r?\n/).length }
function symbol(out, file, kind, name, line, signature) {
  if (out.length >= 50000) return
  out.push({ id: `${file.path}:${line}:${kind}:${name}`, name, kind, language: file.language, path: file.path, line, signature: signature.trim().slice(0, 160) })
}
export function extractAdditionalSymbols(file) {
  if (!['javascript','typescript','java','go','rust'].includes(file.language)) return []
  const out = [], source = file.content
  const patterns = file.language === 'java'
    ? [['class', new RegExp('\\b(class|interface|enum|record)\\s+(' + IDENT + ')', 'g')], ['method', new RegExp('(?:public|private|protected|static|final|abstract|synchronized|\\w|<|>|\\[|\\])[^;{}\\n]*?\\b(' + IDENT + ')\\s*\\([^;{}]*\\)\\s*(?:throws [^{]+)?\\{', 'g')]]
    : file.language === 'go'
      ? [['type', new RegExp('\\btype\\s+(' + IDENT + ')\\s+(?:struct|interface)', 'g')], ['function', new RegExp('\\bfunc\\s+(?:\\([^)]*\\)\\s*)?(' + IDENT + ')\\s*\\(', 'g')]]
      : file.language === 'rust'
        ? [['struct', new RegExp('\\b(?:struct|enum|trait)\\s+(' + IDENT + ')', 'g')], ['function', new RegExp('\\bfn\\s+(' + IDENT + ')\\s*\\(', 'g')]]
        : [['class', new RegExp('\\bclass\\s+(' + IDENT + ')', 'g')], ['function', new RegExp('\\bfunction\\s*(' + IDENT + ')\\s*\\(', 'g')], ['function', new RegExp('\\b(?:const|let|var)\\s+(' + IDENT + ')\\s*=\\s*(?:async\\s*)?(?:function|\\([^)]*\\)\\s*=>|[A-Za-z_$][\\w$]*\\s*=>)', 'g')]]
  for (const [kind, regex] of patterns) {
    for (const match of source.matchAll(regex)) {
      const name = match[2] ?? match[1]
      symbol(out, file, kind, name, lineAt(source, match.index), source.slice(match.index, source.indexOf('\n', match.index) < 0 ? source.length : source.indexOf('\n', match.index)))
    }
  }
  return out
}
export function extractAdditionalImports(file) {
  if (!['javascript','typescript','java','go','rust'].includes(file.language)) return []
  const result = [], lines = file.content.split(/\r?\n/)
  const add = (specifier, line, statement, kind='import') => result.push({specifier, line, statement:statement.trim().slice(0,200), kind})
  for (let i=0;i<lines.length;i++) {
    const line=lines[i], n=i+1
    if (file.language === 'javascript' || file.language === 'typescript') {
      for (const m of line.matchAll(/\bimport\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g)) add(m[1],n,line)
      for (const m of line.matchAll(/\bexport\s+[^'"]*?\s+from\s+['"]([^'"]+)['"]/g)) add(m[1],n,line,'export')
      for (const m of line.matchAll(/\b(?:require|import)\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) add(m[1],n,line,'dynamic-or-require')
    } else if (file.language === 'java') {
      const m=line.match(/^\s*import\s+(?:static\s+)?([\w.]+(?:\.\*)?)\s*;/)
      if(m && !m[1].endsWith('.*')) add(m[1],n,line)
    } else if (file.language === 'go') {
      for (const m of line.matchAll(/["']([^"']+)["']/g)) if (line.includes('import')) add(m[1],n,line)
    } else if (file.language === 'rust') {
      const m=line.match(/^\s*(?:pub\s+)?(?:use|mod)\s+([\w:]+)/)
      if(m) add(m[1],n,line,m[0].includes('mod')?'mod':'use')
    }
  }
  return result
}
function candidates(file, item, goModule) {
  const dir=file.path.includes('/')?file.path.slice(0,file.path.lastIndexOf('/')+1):''
  if (file.language==='javascript'||file.language==='typescript') {
    if(!item.specifier.startsWith('.')) return []
    const parts = []
    for (const part of (dir + item.specifier).split('/')) {
      if (!part || part === '.') continue
      if (part === '..') {
        if (!parts.length) return []
        parts.pop()
      } else parts.push(part)
    }
    const base = parts.join('/')
    return [base, ...['.ts','.tsx','.js','.jsx','.mjs','.cjs','.d.ts'].map(x=>base+x), ...['index.ts','index.tsx','index.js','index.jsx'].map(x=>base+'/'+x)]
  }
  if(file.language==='java') return [item.specifier.replace(/\./g,'/')+'.java']
  if(file.language==='go') {
    if(!goModule || !item.specifier.startsWith(goModule)) return []
    return [item.specifier.slice(goModule.length).replace(/^\//,'')].flatMap(x=>[x+'/placeholder.go',x+'.go'])
  }
  if(file.language==='rust') {
    const name=item.specifier.replace(/^crate::/,'').split('::')[0]
    return [dir+name+'.rs',dir+name+'/mod.rs',name+'.rs',name+'/mod.rs']
  }
  return []
}
export function buildAdditionalDependencyGraph(files, goModule='') {
  const supported=files.filter(f=>['javascript','typescript','java','go','rust'].includes(f.language))
  const paths=new Set(files.map(f=>f.path)), edges=[], unresolved=[]
  for(const file of supported) for(const item of extractAdditionalImports(file)) {
    const target = file.language === 'go' && goModule && item.specifier.startsWith(goModule)
      ? files.find(candidate => candidate.language === 'go' && candidate.path.startsWith(item.specifier.slice(goModule.length).replace(/^\//,'') + '/') && candidate.path.endsWith('.go') && candidate.path !== file.path)?.path
      : candidates(file,item,goModule).find(p=>paths.has(p) && p!==file.path)
    if(target) edges.push({id:[file.path,target,item.line].join('->'),from:file.path,to:target,language:file.language,line:item.line,statement:item.statement,specifier:item.specifier,kind:item.kind,evidence:{path:file.path,line:item.line},status:'verified'})
    else unresolved.push({from:file.path,specifier:item.specifier,line:item.line,statement:item.statement,kind:item.kind,reason:'not-found-in-selected-files-or-external'})
  }
  return {edges,unresolved}
}
