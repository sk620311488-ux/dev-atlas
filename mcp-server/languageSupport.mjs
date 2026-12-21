const EXTENSIONS = new Map([
  ['.dart', 'dart'], ['.py', 'python'], ['.js', 'javascript'], ['.jsx', 'javascript'],
  ['.mjs', 'javascript'], ['.cjs', 'javascript'], ['.ts', 'typescript'], ['.tsx', 'typescript'],
  ['.java', 'java'], ['.go', 'go'], ['.rs', 'rust'],
])
const IDENT = '[A-Za-z_$][\\w$]*'
const ADDITIONAL_LANGUAGES = new Set(['javascript', 'typescript', 'java', 'go', 'rust'])

export function languageForPath(filePath) {
  return EXTENSIONS.get(filePath.slice(filePath.lastIndexOf('.')).toLowerCase()) ?? null
}

function createLineLookup(source) {
  const starts = [0]
  for (let i = 0; i < source.length; i += 1) if (source.charCodeAt(i) === 10) starts.push(i + 1)
  return (offset) => {
    let low = 0, high = starts.length
    while (low < high) {
      const mid = (low + high) >>> 1
      if (starts[mid] <= offset) low = mid + 1
      else high = mid
    }
    return low
  }
}

function symbol(out, file, kind, name, line, signature, limit) {
  if (out.length >= limit) return
  out.push({ id: file.path + ':' + line + ':' + kind + ':' + name, name, kind, language: file.language, path: file.path, line, signature: signature.trim().slice(0, 160) })
}

export function extractAdditionalSymbols(file, limit = 50000) {
  if (!ADDITIONAL_LANGUAGES.has(file.language) || limit <= 0) return []
  const out = [], source = file.content, lineAt = createLineLookup(source)
  const patterns = file.language === 'java'
    ? [['class', new RegExp('\\\\b(class|interface|enum|record)\\\\s+(' + IDENT + ')', 'g')], ['method', new RegExp('(?:public|private|protected|static|final|abstract|synchronized|\\\\w|<|>|\\\\[|\\\\])[^;{}\\\\n]*?\\\\b(' + IDENT + ')\\\\s*\\\\([^;{}]*\\\\)\\\\s*(?:throws [^{]+)?\\\\{', 'g')]]
    : file.language === 'go'
      ? [['type', new RegExp('\\\\btype\\\\s+(' + IDENT + ')\\\\s+(?:struct|interface)', 'g')], ['function', new RegExp('\\\\bfunc\\\\s+(?:\\\\([^)]*\\\\)\\\\s*)?(' + IDENT + ')\\\\s*\\\\(', 'g')]]
      : file.language === 'rust'
        ? [['struct', new RegExp('\\\\b(?:struct|enum|trait)\\\\s+(' + IDENT + ')', 'g')], ['function', new RegExp('\\\\bfn\\\\s+(' + IDENT + ')\\\\s*\\\\(', 'g')]]
        : [['class', new RegExp('\\\\bclass\\\\s+(' + IDENT + ')', 'g')], ['function', new RegExp('\\\\bfunction\\\\s*(' + IDENT + ')\\\\s*\\\\(', 'g')], ['function', new RegExp('\\\\b(?:const|let|var)\\\\s+(' + IDENT + ')\\\\s*=\\\\s*(?:async\\\\s*)?(?:function|\\\\([^)]*\\\\)\\\\s*=>|[A-Za-z_$][\\\\w$]*\\\\s*=>)', 'g')]]
  for (const [kind, regex] of patterns) {
    for (const match of source.matchAll(regex)) {
      if (out.length >= limit) break
      const name = match[2] ?? match[1]
      const line = lineAt(match.index)
      const end = source.indexOf('\\n', match.index)
      symbol(out, file, kind, name, line, source.slice(match.index, end < 0 ? source.length : end), limit)
    }
  }
  return out
}

function withoutJsComments(source) {
  let result = '', quote = '', escaped = false, lineComment = false, blockComment = false
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i], next = source[i + 1]
    if (lineComment) {
      if (ch === '\\n') { lineComment = false; result += '\\n' } else result += ' '
      continue
    }
    if (blockComment) {
      if (ch === '*' && next === '/') { result += '  '; i += 1; blockComment = false }
      else result += ch === '\\n' ? '\\n' : ' '
      continue
    }
    if (quote) {
      result += ch
      if (escaped) escaped = false
      else if (ch === '\\\\') escaped = true
      else if (ch === quote) quote = ''
      continue
    }
    if (ch === '/' && next === '/') { result += '  '; i += 1; lineComment = true; continue }
    if (ch === '/' && next === '*') { result += '  '; i += 1; blockComment = true; continue }
    if (ch === "'" || ch === '"' || ch === '\`') quote = ch
    result += ch
  }
  return result
}

export function extractAdditionalImports(file) {
  if (!ADDITIONAL_LANGUAGES.has(file.language)) return []
  const result = [], lines = file.content.split(/\\r?\\n/)
  const add = (specifier, line, statement, kind = 'import') => result.push({ specifier, line, statement: statement.trim().slice(0, 200), kind })
  if (file.language === 'javascript' || file.language === 'typescript') {
    const cleanLines = withoutJsComments(file.content).split(/\\r?\\n/)
    for (let i = 0; i < cleanLines.length; i += 1) {
      const line = cleanLines[i]
      for (const m of line.matchAll(/\\bimport\\s+(?:[^'"]*?\\s+from\\s+)?['"]([^'"]+)['"]/g)) add(m[1], i + 1, lines[i])
      for (const m of line.matchAll(/\\bexport\\s+[^'"]*?\\s+from\\s+['"]([^'"]+)['"]/g)) add(m[1], i + 1, lines[i], 'export')
      for (const m of line.matchAll(/\\b(?:require|import)\\s*\\(\\s*['"]([^'"]+)['"]\\s*\\)/g)) add(m[1], i + 1, lines[i], 'dynamic-or-require')
    }
    return result
  }
  if (file.language === 'go') {
    let inGroup = false
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i]
      if (!inGroup && /^\\s*import\\s*\\(/.test(line)) { inGroup = true; continue }
      if (inGroup && /^\\s*\\)/.test(line)) { inGroup = false; continue }
      const single = !inGroup && /^\\s*import\\s+/.test(line)
      if (!inGroup && !single) continue
      const match = line.match(/^\\s*(?:[A-Za-z_]\\w*\\s+)?["']([^"']+)["']/)
      if (match) add(match[1], i + 1, line)
    }
    return result
  }
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (file.language === 'java') {
      const match = line.match(/^\\s*import\\s+(static\\s+)?([\\w.]+(?:\\.\\*)?)\\s*;/)
      if (match && !match[2].endsWith('.*')) {
        const specifier = match[1] ? match[2].split('.').slice(0, -1).join('.') : match[2]
        if (specifier) add(specifier, i + 1, line)
      }
    } else if (file.language === 'rust') {
      const match = line.match(/^\\s*(?:pub\\s+)?(?:use|mod)\\s+([\\w:]+)/)
      if (match) add(match[1], i + 1, line, /^\\s*(?:pub\\s+)?mod\\b/.test(line) ? 'mod' : 'use')
    }
  }
  return result
}

function normalizeRelativePath(value) {
  const parts = []
  for (const part of value.replace(/\\\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (!parts.length) return null
      parts.pop()
    } else parts.push(part)
  }
  return parts.join('/')
}

function javaSourceRoots(files) {
  const roots = new Set()
  for (const file of files) {
    if (file.language !== 'java') continue
    const parts = file.path.split('/')
    for (let i = 0; i < parts.length - 2; i += 1) {
      if (parts[i] === 'src' && ['main', 'test'].includes(parts[i + 1]) && parts[i + 2] === 'java') roots.add(parts.slice(0, i + 3).join('/') + '/')
    }
    if (parts[0] === 'java') roots.add('java/')
  }
  return [...roots]
}

function candidates(file, item, goModules, javaRoots) {
  const dir = file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/') + 1) : ''
  if (file.language === 'javascript' || file.language === 'typescript') {
    if (!item.specifier.startsWith('.')) return []
    const base = normalizeRelativePath(dir + item.specifier)
    if (!base) return []
    return [base, ...['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.d.ts'].map(x => base + x), ...['index.ts', 'index.tsx', 'index.js', 'index.jsx'].map(x => base + '/' + x)]
  }
  if (file.language === 'java') {
    const relative = item.specifier.replace(/\\./g, '/') + '.java'
    return [relative, ...javaRoots.map(root => root + relative)]
  }
  if (file.language === 'rust') {
    const name = item.specifier.replace(/^crate::/, '').split('::')[0]
    return [dir + name + '.rs', dir + name + '/mod.rs', name + '.rs', name + '/mod.rs']
  }
  if (file.language === 'go') {
    const module = goModules.filter(entry => item.specifier === entry.module || item.specifier.startsWith(entry.module + '/')).sort((a, b) => b.module.length - a.module.length)[0]
    if (!module) return []
    const suffix = item.specifier.slice(module.module.length).replace(/^\\//, '')
    return [normalizeRelativePath(module.directory + '/' + suffix)].filter(Boolean)
  }
  return []
}

export function buildAdditionalDependencyGraph(files, goModuleInput = '') {
  const supported = files.filter(file => ADDITIONAL_LANGUAGES.has(file.language))
  const paths = new Set(files.map(file => file.path)), edges = [], unresolved = []
  const goModules = (Array.isArray(goModuleInput) ? goModuleInput : [{ module: goModuleInput, directory: '' }])
    .filter(entry => entry && entry.module).map(entry => ({ module: entry.module, directory: entry.directory ?? '' }))
  const javaRoots = javaSourceRoots(files)
  for (const file of supported) {
    for (const item of extractAdditionalImports(file)) {
      let targets = []
      if (file.language === 'go') {
        const dirs = candidates(file, item, goModules, javaRoots)
        if (dirs.length) {
          const dir = dirs[0].replace(/\\/$/, '')
          targets = files.filter(candidate => candidate.language === 'go' && candidate.path.startsWith(dir + '/') && candidate.path.endsWith('.go') && candidate.path !== file.path).map(candidate => candidate.path)
        }
      } else {
        const target = candidates(file, item, goModules, javaRoots).find(candidate => paths.has(candidate) && candidate !== file.path)
        if (target) targets = [target]
      }
      if (targets.length) {
        for (const target of targets) edges.push({ id: [file.path, target, item.line].join('->'), from: file.path, to: target, language: file.language, line: item.line, statement: item.statement, specifier: item.specifier, kind: item.kind, evidence: { path: file.path, line: item.line }, status: 'verified' })
      } else unresolved.push({ from: file.path, specifier: item.specifier, line: item.line, statement: item.statement, kind: item.kind, reason: 'not-found-in-selected-files-or-external' })
    }
  }
  return { edges, unresolved }
}
