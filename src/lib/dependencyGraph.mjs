const IDENTIFIER = /^[A-Za-z_]\\w*$/

function normalise(path) {
  const parts = []
  for (const part of String(path ?? '').replace(/\\\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (!parts.length) return null
      parts.pop()
    } else parts.push(part)
  }
  return parts.join('/')
}

function parsePython(source, path) {
  const imports = []
  const lines = String(source).split(/\\r?\\n/)
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    let match = trimmed.match(/^import\\s+(.+)$/)
    if (match) {
      for (const part of match[1].split(',')) {
        const name = part.trim().split(/\\s+as\\s+/)[0]
        if (/^[A-Za-z_]\\w*(?:\\.[A-Za-z_]\\w*)*$/.test(name)) imports.push({ specifier: name, line: index + 1, statement: trimmed, kind: 'import' })
      }
      continue
    }
    match = trimmed.match(/^from\\s+([.A-Za-z_]\\w*(?:\\.[A-Za-z_]\\w*)*)\\s+import\\s+(.+)$/)
    if (match) {
      const names = match[2].replace(/^\\(|\\)$/g, '').split(',')
      const base = match[1]
      const relative = base.startsWith('.')
      const module = base.replace(/^\\.+/, '')
      if (module) imports.push({ specifier: base, line: index + 1, statement: trimmed, kind: 'from-import', importedNames: names.map((name) => name.trim().split(/\\s+as\\s+/)[0]).filter((name) => IDENTIFIER.test(name)), relative })
      else {
        for (const name of names.map((item) => item.trim().split(/\\s+as\\s+/)[0]).filter((item) => IDENTIFIER.test(item))) {
          imports.push({ specifier: base + name, line: index + 1, statement: trimmed, kind: 'from-import', relative: true })
        }
      }
    }
  }
  return imports
}

function parseDart(source) {
  const imports = []
  const lines = String(source).split(/\\r?\\n/)
  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim()
    if (!trimmed || trimmed.startsWith('//')) continue
    const match = trimmed.match(/^(import|export|part)\\s+['"]([^'"]+)['"]/)
    if (match) imports.push({ specifier: match[2], line: index + 1, statement: trimmed, kind: match[1] })
  }
  return imports
}

function pythonCandidates(specifier, fromPath, relative) {
  const fromDir = fromPath.split('/').slice(0, -1).join('/')
  let module = specifier
  if (relative) {
    const dotCount = (specifier.match(/^\\.+/)?.[0] ?? '').length
    module = specifier.replace(/^\\.+/, '')
    const packageBase = fromPath.endsWith('/__init__.py') ? fromDir : fromDir.split('/').slice(0, Math.max(0, dotCount - 1)).join('/')
    const prefix = packageBase ? packageBase + '/' : ''
    return [prefix + module.replace(/\\./g, '/') + '.py', prefix + module.replace(/\\./g, '/') + '/__init__.py']
  }
  const base = module.replace(/\\./g, '/')
  return [base + '.py', base + '/__init__.py']
}

function resolveDart(specifier, fromPath, packageName) {
  if (specifier.startsWith('dart:')) return null
  if (specifier.startsWith('package:')) {
    const rest = specifier.slice('package:'.length)
    const slash = rest.indexOf('/')
    if (slash < 1) return null
    const name = rest.slice(0, slash)
    if (packageName && name !== packageName) return null
    return normalise('lib/' + rest.slice(slash + 1))
  }
  return normalise(fromPath.split('/').slice(0, -1).concat(specifier).join('/'))
}

function isSupportedPath(path, language) {
  return language === 'python' ? path.endsWith('.py') : path.endsWith('.dart')
}

/**
 * Extracts only explicit import/export/part directives and resolves them to files
 * present in the same selected repository. No inferred call or symbol edges are made.
 */
export function buildDependencyGraph(sourceFiles, options = {}) {
  const files = Array.from(sourceFiles ?? []).filter((file) =>
    file && typeof file.path === 'string' && typeof file.content === 'string' &&
    ['dart', 'python'].includes(file.language)
  )
  const fileMap = new Map(files.map((file) => [normalise(file.path), file]))
  const packageName = options.packageName ?? ''
  const edges = []
  const unresolved = []
  const seen = new Set()

  for (const file of files) {
    const imports = file.language === 'python'
      ? parsePython(file.content, file.path)
      : parseDart(file.content)
    for (const item of imports) {
      let candidates = []
      if (file.language === 'python') {
        candidates = pythonCandidates(item.specifier, file.path, item.relative)
        if (item.kind === 'from-import' && item.importedNames?.length) {
          const base = candidates.slice()
          for (const name of item.importedNames) {
            if (IDENTIFIER.test(name)) {
              for (const candidate of base) {
                const packageDir = candidate.endsWith('/__init__.py') ? candidate.slice(0, -'/__init__.py'.length) : null
                if (packageDir) candidates.push(packageDir + '/' + name + '.py', packageDir + '/' + name + '/__init__.py')
              }
            }
          }
        }
      } else {
        const target = resolveDart(item.specifier, file.path, packageName)
        if (target) candidates = [target]
      }

      const targetPath = candidates.map(normalise).find((candidate) =>
        candidate && candidate !== normalise(file.path) && fileMap.has(candidate) &&
        isSupportedPath(candidate, file.language)
      )
      if (!targetPath) {
        unresolved.push({
          from: normalise(file.path),
          specifier: item.specifier,
          line: item.line,
          statement: item.statement.slice(0, 200),
          kind: item.kind,
          reason: file.language === 'dart' && /^(?:dart:|package:)/.test(item.specifier)
            ? 'external-or-unmatched-package'
            : 'not-found-in-selected-files',
        })
        continue
      }

      const id = [normalise(file.path), targetPath, item.line, item.kind].join('->')
      if (seen.has(id)) continue
      seen.add(id)
      edges.push({
        id,
        from: normalise(file.path),
        to: targetPath,
        language: file.language,
        line: item.line,
        statement: item.statement.slice(0, 200),
        specifier: item.specifier,
        kind: item.kind,
        evidence: { path: normalise(file.path), line: item.line },
        status: 'verified',
      })
    }
  }

  edges.sort((a, b) => a.from.localeCompare(b.from) || a.line - b.line || a.to.localeCompare(b.to))
  unresolved.sort((a, b) => a.from.localeCompare(b.from) || a.line - b.line)
  return {
    schemaVersion: 1,
    edges,
    unresolved,
    summary: {
      filesAnalysed: files.length,
      verifiedEdges: edges.length,
      unresolvedImports: unresolved.length,
      pythonEdges: edges.filter((edge) => edge.language === 'python').length,
      dartEdges: edges.filter((edge) => edge.language === 'dart').length,
    },
  }
}
