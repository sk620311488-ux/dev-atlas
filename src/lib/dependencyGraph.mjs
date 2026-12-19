export const DEPENDENCY_CACHE_KEY = 'dev-atlas.dependency-imports.v1'
const IDENTIFIER = /^[A-Za-z_]\w*$/

function normalise(path) {
  const parts = []
  for (const part of String(path ?? '').replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') { if (!parts.length) return null; parts.pop() }
    else parts.push(part)
  }
  return parts.join('/')
}

function parsePython(source) {
  const imports = []
  const lines = String(source).split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    let match = trimmed.match(/^import\s+(.+)$/)
    if (match) {
      for (const part of match[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0]
        if (/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(name)) imports.push({ specifier: name, line: index + 1, statement: trimmed, kind: 'import' })
      }
      continue
    }
    match = trimmed.match(/^from\s+(\.*[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*|\.+)\s+import\s+(.+)$/)
    if (match) {
      const base = match[1]
      const names = match[2].replace(/^\(|\)$/g, '').split(',').map((name) => name.trim().split(/\s+as\s+/)[0]).filter((name) => IDENTIFIER.test(name))
      imports.push({ specifier: base, line: index + 1, statement: trimmed, kind: 'from-import', importedNames: names, relative: base.startsWith('.') })
    }
  }
  return imports
}

function parseDart(source) {
  const imports = []
  const lines = String(source).split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim()
    if (!trimmed || trimmed.startsWith('//')) continue
    const match = trimmed.match(/^(import|export|part)\s+['"]([^'"]+)['"]/)
    if (match) imports.push({ specifier: match[2], line: index + 1, statement: trimmed, kind: match[1] })
  }
  return imports
}

export function extractDependencyImports(file) {
  if (!file || typeof file.path !== 'string' || typeof file.content !== 'string' || !['dart', 'python'].includes(file.language)) return null
  return {
    path: normalise(file.path),
    language: file.language,
    imports: file.language === 'python' ? parsePython(file.content) : parseDart(file.content),
  }
}

function pythonCandidates(item, fromPath) {
  const fromDir = fromPath.split('/').slice(0, -1).join('/')
  const specifier = item.specifier
  if (item.relative) {
    const dotCount = (specifier.match(/^\.+/)?.[0] ?? '').length
    const module = specifier.replace(/^\.+/, '')
    const directoryParts = fromDir ? fromDir.split('/') : []
    const packageBase = directoryParts.slice(0, Math.max(0, directoryParts.length - (dotCount - 1))).join('/')
    const prefix = packageBase ? packageBase + '/' : ''
    const candidates = [prefix + module.replace(/\./g, '/') + '.py', prefix + module.replace(/\./g, '/') + '/__init__.py']
    for (const name of item.importedNames ?? []) {
      if (IDENTIFIER.test(name)) {
        candidates.push(prefix + module.replace(/\./g, '/') + '/' + name + '.py')
        candidates.push(prefix + module.replace(/\./g, '/') + '/' + name + '/__init__.py')
      }
    }
    return candidates
  }
  const base = specifier.replace(/\./g, '/')
  const candidates = []
  for (const name of item.importedNames ?? []) {
    if (IDENTIFIER.test(name)) candidates.push(base + '/' + name + '.py', base + '/' + name + '/__init__.py')
  }
  candidates.push(base + '.py', base + '/__init__.py')
  if (fromDir) {
    for (const name of item.importedNames ?? []) {
      if (IDENTIFIER.test(name)) candidates.push(fromDir + '/' + base + '/' + name + '.py', fromDir + '/' + base + '/' + name + '/__init__.py')
    }
    candidates.push(fromDir + '/' + base + '.py', fromDir + '/' + base + '/__init__.py')
  }
  return candidates
}

function resolveDart(specifier, fromPath, packageName) {
  if (specifier.startsWith('dart:')) return null
  if (specifier.startsWith('package:')) {
    const rest = specifier.slice(8)
    const slash = rest.indexOf('/')
    if (slash < 1) return null
    const name = rest.slice(0, slash)
    if (!packageName || name !== packageName) return null
    return normalise('lib/' + rest.slice(slash + 1))
  }
  return normalise(fromPath.split('/').slice(0, -1).concat(specifier).join('/'))
}

function validDescriptor(file) {
  return file && typeof file.path === 'string' && ['dart', 'python'].includes(file.language) &&
    Number.isFinite(file.size) && file.size >= 0 && Number.isFinite(file.lastModified) && file.lastModified >= 0 &&
    Array.isArray(file.imports) && file.imports.every((item) => item && typeof item.specifier === 'string' && Number.isInteger(item.line) && item.line > 0 && typeof item.statement === 'string')
}

export function mergeDependencyImportCache(previousCache, plan, scannedFiles, options = {}) {
  const previous = new Map((previousCache?.files ?? []).map((file) => [file.path, file]))
  const scanned = new Map(Array.from(scannedFiles ?? []).map((file) => [file.path, file]))
  const files = []
  for (const descriptor of plan.unchangedFiles) {
    const cached = previous.get(descriptor.path)
    if (cached) files.push(cached)
  }
  for (const descriptor of [...plan.newFiles, ...plan.changedFiles]) {
    const current = scanned.get(descriptor.path)
    if (current) files.push({ ...descriptor, imports: current.imports })
  }
  files.sort((a, b) => a.path.localeCompare(b.path))
  return { schemaVersion: 1, packageName: options.packageName ?? previousCache?.packageName ?? '', files }
}

export function buildDependencyGraphFromCache(cache, options = {}) {
  const packageName = options.packageName ?? cache?.packageName ?? '';
  const filePaths = new Set((cache?.files ?? []).map((file) => file.path))
  const edges = []
  const unresolved = []
  const seen = new Set()
  for (const file of cache?.files ?? []) {
    for (const item of file.imports ?? []) {
      const candidates = file.language === 'python'
        ? pythonCandidates(item, file.path)
        : [resolveDart(item.specifier, file.path, packageName)].filter(Boolean)
      const target = candidates.map(normalise).find((path) => path && path !== file.path && filePaths.has(path) && (file.language === 'python' ? path.endsWith('.py') : path.endsWith('.dart')))
      if (!target) {
        unresolved.push({ from: file.path, specifier: item.specifier, line: item.line, statement: item.statement.slice(0, 200), kind: item.kind, reason: file.language === 'dart' && /^(?:dart:|package:)/.test(item.specifier) ? 'external-or-unmatched-package' : 'not-found-in-selected-files' })
        continue
      }
      const id = [file.path, target, item.line, item.kind].join('->')
      if (seen.has(id)) continue
      seen.add(id)
      edges.push({ id, from: file.path, to: target, language: file.language, line: item.line, statement: item.statement.slice(0, 200), specifier: item.specifier, kind: item.kind, evidence: { path: file.path, line: item.line }, status: 'verified' })
    }
  }
  edges.sort((a, b) => a.from.localeCompare(b.from) || a.line - b.line || a.to.localeCompare(b.to))
  unresolved.sort((a, b) => a.from.localeCompare(b.from) || a.line - b.line)
  return { schemaVersion: 1, edges, unresolved, summary: { filesAnalysed: filePaths.size, verifiedEdges: edges.length, unresolvedImports: unresolved.length, pythonEdges: edges.filter((edge) => edge.language === 'python').length, dartEdges: edges.filter((edge) => edge.language === 'dart').length } }
}

export function buildDependencyGraph(sourceFiles, options = {}) {
  const descriptors = Array.from(sourceFiles ?? []).map((file) => {
    const parsed = extractDependencyImports(file)
    return parsed ? { ...parsed, size: file.size ?? 0, lastModified: file.lastModified ?? 0 } : null
  }).filter(Boolean)
  return buildDependencyGraphFromCache({ files: descriptors }, options)
}

export function saveDependencyImportCache(cache, storage = defaultStorage()) {
  if (!cache || cache.schemaVersion !== 1 || !Array.isArray(cache.files) || !cache.files.every(validDescriptor) || !storage) return false
  try { storage.setItem(DEPENDENCY_CACHE_KEY, JSON.stringify(cache)); return true } catch { return false }
}

export function loadDependencyImportCache(storage = defaultStorage()) {
  if (!storage) return null
  try {
    const raw = storage.getItem(DEPENDENCY_CACHE_KEY)
    if (!raw) return null
    const value = JSON.parse(raw)
    return value?.schemaVersion === 1 && Array.isArray(value.files) && value.files.every(validDescriptor) && (value.packageName === undefined || typeof value.packageName === 'string') ? value : null
  } catch { return null }
}

export function clearDependencyImportCache(storage = defaultStorage()) {
  if (!storage) return false
  try { storage.removeItem(DEPENDENCY_CACHE_KEY); return true } catch { return false }
}

function defaultStorage() {
  try { return globalThis.localStorage ?? null } catch { return null }
}
