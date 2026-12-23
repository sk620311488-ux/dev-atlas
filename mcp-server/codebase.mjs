import { readdir, readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { buildRepositoryIndex } from '../src/lib/repositoryIndex.mjs'
import { buildSymbolIndex, MAX_SYMBOL_SOURCE_FILE_BYTES, MAX_SYMBOL_SOURCE_TOTAL_BYTES } from '../src/lib/symbolIndex.mjs'
import { buildDependencyGraph } from '../src/lib/dependencyGraph.mjs'
import { buildHierarchicalGraph } from '../src/lib/hierarchicalGraph.mjs'
import { parseExternalDependencies } from '../src/lib/externalDependencies.mjs'
import { languageForPath, extractAdditionalSymbols, buildAdditionalDependencyGraph } from './languageSupport.mjs'
import { createArchitectureQueries } from '../src/lib/intelligence/architectureQueries.mjs'
import { analyzeFullStackArchitecture, isFullStackSourcePath, FULL_STACK_LIMITS } from '../src/lib/intelligence/fullStackArchitecture.mjs'
import { buildFunctionCallGraph, analyzeFunctionImpact } from './functionCallGraph.mjs'

const IGNORED = new Set(['.git', '.dart_tool', '.idea', '.pytest_cache', '.mypy_cache', '.tox', '.venv', '.next', '.gradle', '__pycache__', 'build', 'coverage', 'dist', 'node_modules', 'pods', 'target', 'venv', 'vendor'])
const MAX_FILES = 20000
const MAX_MANIFEST_BYTES = 2 * 1024 * 1024

function jsonResult(value) {
  return JSON.stringify(value, null, 2)
}

function safeRelativePath(value) {
  const normalized = String(value ?? '').replace(/\\/g, '/')
  if (!normalized || normalized.startsWith('/') || normalized.split('/').some((part) => part === '..')) return null
  return normalized.replace(/^\.\//, '')
}

async function walk(root, relative = '', output = []) {
  const directory = path.join(root, relative)
  const entries = await readdir(directory, { withFileTypes: true })
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    if (output.length >= MAX_FILES) break
    if (entry.name.startsWith('.') && entry.name !== '.github') continue
    if (IGNORED.has(entry.name.toLowerCase())) continue
    const child = relative ? relative + '/' + entry.name : entry.name
    if (entry.isDirectory()) {
      await walk(root, child, output)
      continue
    }
    if (!entry.isFile()) continue
    const extension = path.extname(entry.name).toLowerCase()
    const lower = entry.name.toLowerCase()
    const language = languageForPath(child) ?? (extension === '.sql' ? 'sql' : null)
    if (!language && !['pubspec.yaml', 'requirements.txt', 'pyproject.toml', 'pipfile', 'setup.py', 'setup.cfg', 'package.json', 'go.mod', 'Cargo.toml', 'pom.xml', 'build.gradle', 'build.gradle.kts'].includes(lower)) continue
    const info = await stat(path.join(root, child))
    output.push({ path: child, name: entry.name, size: info.size, lastModified: info.mtimeMs, language: language ?? 'config', kind: language ? 'source' : 'manifest' })
  }
  return output
}

function goModulesFromManifests(manifests) {
  return manifests.filter((file) => file.name.toLowerCase() === 'go.mod').flatMap((manifest) => {
    const module = manifest.content.match(/^module\s+([^\s]+)/m)?.[1]
    if (!module) return []
    const directory = path.posix.dirname(manifest.path)
    return [{ module, directory: directory === '.' ? '' : directory }]
  })
}
function packageNameFromManifests(manifests) {
  const pubspec = manifests.find((file) => file.name.toLowerCase() === 'pubspec.yaml')
  if (!pubspec) return ''
  return pubspec.content.match(/^name:\s*([A-Za-z0-9_]+)/m)?.[1] ?? ''
}

export async function createCodebaseService(repositoryPath) {
  if (!repositoryPath || !path.isAbsolute(repositoryPath)) throw new Error('Provide an absolute repository path.')
  const root = await realpath(path.resolve(repositoryPath))
  const rootInfo = await stat(root)
  if (!rootInfo.isDirectory()) throw new Error('Repository path must be a directory.')
  if (root === path.parse(root).root) throw new Error('Choose a project directory, not a filesystem root.')

  let snapshot = null
  let fullStackCache = null
  let architectureQueryCache = null

  async function refresh() {
    const descriptors = await walk(root)
    const sourceFiles = []
    const manifests = []
    let scannedBytes = 0
    let skippedSourceFiles = 0

    for (const descriptor of descriptors) {
      const absolute = path.resolve(root, descriptor.path)
      if (!absolute.startsWith(root + path.sep)) continue
      if (descriptor.kind === 'manifest') {
        if (descriptor.size > MAX_MANIFEST_BYTES) continue
        try {
          const resolved = await realpath(absolute)
          if (!resolved.startsWith(root + path.sep)) continue
          const content = await readFile(resolved, 'utf8')
          if (Buffer.byteLength(content, 'utf8') <= MAX_MANIFEST_BYTES) manifests.push({ ...descriptor, content })
        } catch { /* unreadable manifests are omitted */ }
        continue
      }
      if (descriptor.size > MAX_SYMBOL_SOURCE_FILE_BYTES || scannedBytes + descriptor.size > MAX_SYMBOL_SOURCE_TOTAL_BYTES) {
        skippedSourceFiles += 1
        continue
      }
      try {
        const resolved = await realpath(absolute)
        if (!resolved.startsWith(root + path.sep)) { skippedSourceFiles++; continue }
        const content = await readFile(resolved, 'utf8')
        const actualBytes = Buffer.byteLength(content, 'utf8')
        if (actualBytes > MAX_SYMBOL_SOURCE_FILE_BYTES || scannedBytes + actualBytes > MAX_SYMBOL_SOURCE_TOTAL_BYTES) {
          skippedSourceFiles += 1
          continue
        }
        scannedBytes += actualBytes
        sourceFiles.push({ ...descriptor, size: actualBytes, content })
      } catch {
        skippedSourceFiles += 1
      }
    }

    const repositoryIndex = buildRepositoryIndex(descriptors.filter((file) => ['dart','python','javascript','typescript','java','go','rust','config'].includes(file.language)).map((file) => ({ name: file.name, relativePath: file.path, size: file.size })))
    repositoryIndex.files = descriptors.map((file) => ({ path:file.path, name:file.name, extension:path.extname(file.name).toLowerCase(), language:file.language, kind:file.kind, size:file.size })).sort((a,b)=>a.path.localeCompare(b.path))
    repositoryIndex.repositoryName = path.basename(root)
    const maxSymbols = 50000
    const baseSymbols = buildSymbolIndex(sourceFiles.filter((file) => ['dart','python'].includes(file.language)), undefined, maxSymbols)
    const extraSymbols = []
    const remainingSymbols = Math.max(0, maxSymbols - baseSymbols.symbols.length)
    for (const file of sourceFiles) {
      if (remainingSymbols <= extraSymbols.length) break
      if (!['dart','python','sql'].includes(file.language)) extraSymbols.push(...extractAdditionalSymbols(file, remainingSymbols - extraSymbols.length))
    }
    const combinedSymbols = baseSymbols.symbols.concat(extraSymbols)
    const symbols = { ...baseSymbols, symbols: combinedSymbols, summary: { ...baseSymbols.summary, totalSymbols: combinedSymbols.length, truncated: baseSymbols.summary.truncated || combinedSymbols.length >= maxSymbols } }
    const packageName = packageNameFromManifests(manifests)
    const baseDependencies = buildDependencyGraph(sourceFiles.filter((file) => ['dart','python'].includes(file.language)), { packageName })
    const additionalDependencies = buildAdditionalDependencyGraph(sourceFiles.filter(file=>file.language!=='sql'), goModulesFromManifests(manifests))
    const dependencies = { ...baseDependencies, edges: baseDependencies.edges.concat(additionalDependencies.edges), unresolved: baseDependencies.unresolved.concat(additionalDependencies.unresolved) }
    const hierarchy = buildHierarchicalGraph(repositoryIndex.files, dependencies.edges)
    const functionCallGraph = buildFunctionCallGraph(sourceFiles.filter(file=>file.language!=='sql'), symbols.symbols)
    const external = parseExternalDependencies(manifests)

    fullStackCache = null
    architectureQueryCache = null
    snapshot = {
      repository: { name: path.basename(root), path: root, indexedAt: new Date().toISOString(), projectType: repositoryIndex.projectType },
      files: repositoryIndex.files,
      sourceFiles,
      symbols: symbols.symbols,
      dependencies,
      functionCallGraph,
      modules: hierarchy.modules,
      moduleEdges: hierarchy.edges,
      externalDependencies: external.dependencies,
      coverage: {
        discoveredFiles: descriptors.length,
        indexedFiles: repositoryIndex.files.length,
        scannedSourceFiles: sourceFiles.length,
        skippedSourceFiles,
        scannedBytes,
        symbolCount: symbols.summary.totalSymbols,
        symbolsTruncated: symbols.summary.truncated,
        fileLimitReached: descriptors.length >= MAX_FILES,
        sourceByteLimit: skippedSourceFiles > 0,
      },
    }
    return getSummary()
  }

  function requireSnapshot() {
    if (!snapshot) throw new Error('Repository index is not ready. Call refresh_repository_index first.')
    return snapshot
  }

  function getFullStackArchitecture({ limit = 500 } = {}) {
    const data = requireSnapshot()
    if (!Number.isInteger(limit) || limit < 1 || limit > 2000) throw new RangeError('Limit must be between 1 and 2000.')
    const eligible = data.sourceFiles.filter(file => isFullStackSourcePath(file.path))
    const graph = fullStackCache ??= analyzeFullStackArchitecture(eligible.slice(0, FULL_STACK_LIMITS.files))
    const nodes = graph.nodes.slice(0, limit)
    const ids = new Set(nodes.map(node => node.id))
    const edges = graph.edges.filter(edge => ids.has(edge.from) && ids.has(edge.to)).slice(0, limit)
    const unresolved = graph.unresolved.slice(0, limit)
    return { ...graph, nodes, edges, unresolved, indexCoverage: data.coverage,
      resultTruncated: eligible.length > FULL_STACK_LIMITS.files || nodes.length < graph.nodes.length || edges.length < graph.edges.length || unresolved.length < graph.unresolved.length }
  }

  function queryArchitecture(method, options) {
    const data = requireSnapshot()
    const eligible = data.sourceFiles.filter(file => isFullStackSourcePath(file.path))
    const graph = fullStackCache ??= analyzeFullStackArchitecture(eligible.slice(0, FULL_STACK_LIMITS.files))
    const queries = architectureQueryCache ??= createArchitectureQueries(graph, {
      indexedAt: data.repository.indexedAt,
      indexCoverage: data.coverage,
      partial: eligible.length > FULL_STACK_LIMITS.files,
    })
    if (!Object.hasOwn(queries, method)) throw new Error('Unsupported architecture query.')
    return queries[method](options)
  }

  function getSummary() {
    const data = requireSnapshot()
    return {
      repository: data.repository,
      coverage: data.coverage,
      counts: {
        files: data.files.length,
        modules: data.modules.length,
        symbols: data.symbols.length,
        verifiedDependencies: data.dependencies.edges.length,
        unresolvedImports: data.dependencies.unresolved.length,
        declaredExternalPackages: data.externalDependencies.length,
        functionNodes: data.functionCallGraph.nodes.length,
        functionCallRelationships: data.functionCallGraph.edges.length,
        unresolvedFunctionCalls: data.functionCallGraph.unresolved.length,
      },
      limitations: [
        'Source analysis supports Dart, Python, JavaScript, TypeScript, Java, Go, and Rust using lightweight language adapters.',
        'Symbol and import extraction are heuristic first-pass analysis, not compiler-grade parsing; language-specific resolution may be incomplete.',
        'Only explicit imports resolved to another indexed file become verified dependency edges.',
        'Manifest entries are declared packages, not proof that a package is installed or used.',
        'Function call relationships are heuristic static-name candidates, not compiler or runtime guarantees.',
        'Results are a point-in-time local scan; refresh after changing the repository.',
      ],
    }
  }

  function searchCode(query, limit = 25) {
    const data = requireSnapshot()
    const term = query.trim().toLowerCase()
    if (!term) return { results: [], message: 'Enter a non-empty search query.' }
    const cap = Math.min(Math.max(Number(limit) || 25, 1), 100)
    const files = data.files.filter((file) => file.path.toLowerCase().includes(term)).slice(0, cap).map((file) => ({ type: 'file', ...file }))
    const symbols = data.symbols.filter((symbol) => [symbol.name, symbol.kind, symbol.path, symbol.signature].join(' ').toLowerCase().includes(term)).slice(0, cap).map((symbol) => ({ type: 'symbol', ...symbol }))
    return { query, files, symbols, truncated: files.length + symbols.length >= cap }
  }

  function getSymbolContext(symbolName, filePath) {
    const data = requireSnapshot()
    const matches = data.symbols.filter((symbol) => (symbol.id === symbolName || symbol.name.toLowerCase() === symbolName.toLowerCase()) && (!filePath || symbol.path === filePath))
    return matches.map((symbol) => ({
      symbol,
      incoming: data.dependencies.edges.filter((edge) => edge.to === symbol.path),
      outgoing: data.dependencies.edges.filter((edge) => edge.from === symbol.path),
    }))
  }

  function getFunctionCallGraph({ filePath, symbolId, limit = 500 } = {}) {
    const data = requireSnapshot()
    let scopedNodes = data.functionCallGraph.nodes
    if (filePath) scopedNodes = scopedNodes.filter((node) => node.path === safeRelativePath(filePath))
    if (symbolId) scopedNodes = scopedNodes.filter((node) => node.id === symbolId || node.name.toLowerCase() === symbolId.toLowerCase())
    const cap = Math.min(Math.max(Number(limit) || 500, 1), 2000)
    const seedNodes = scopedNodes.slice(0, cap)
    const scopedIds = new Set(seedNodes.map((node) => node.id))
    // Keep both ends of cross-file edges when either endpoint matches the requested scope.
    const matchingEdges = data.functionCallGraph.edges.filter((edge) => scopedIds.has(edge.from) || scopedIds.has(edge.to))
    const edges = matchingEdges.slice(0, cap)
    const includedIds = new Set(scopedIds)
    for (const edge of edges) { includedIds.add(edge.from); includedIds.add(edge.to) }
    const nodes = data.functionCallGraph.nodes.filter((node) => includedIds.has(node.id))
    return {
      nodes, edges,
      unresolved: data.functionCallGraph.unresolved.filter((item) => scopedIds.has(item.from)).slice(0, cap),
      summary: {
        nodes: nodes.length,
        relationships: edges.length,
        totalMatchingFunctions: scopedNodes.length,
        truncated: scopedNodes.length > cap || matchingEdges.length > cap,
      },
      limitations: data.functionCallGraph.limitations,
    }
  }

  function getFunctionImpact(symbolId, maxDepth = 20) {
    return analyzeFunctionImpact(requireSnapshot().functionCallGraph, symbolId, maxDepth)
  }

  function getDependencies(filePath) {
    const data = requireSnapshot()
    const normalized = safeRelativePath(filePath)
    if (!normalized || !data.files.some((file) => file.path === normalized)) throw new Error('File is not part of the indexed repository.')
    return {
      file: normalized,
      incoming: data.dependencies.edges.filter((edge) => edge.to === normalized),
      outgoing: data.dependencies.edges.filter((edge) => edge.from === normalized),
      unresolved: data.dependencies.unresolved.filter((edge) => edge.from === normalized),
    }
  }

  function analyzeImpact(filePath, maxDepth = 20) {
    const data = requireSnapshot()
    const normalized = safeRelativePath(filePath)
    if (!normalized || !data.files.some((file) => file.path === normalized)) throw new Error('File is not part of the indexed repository.')
    const reverse = new Map()
    for (const edge of data.dependencies.edges) {
      if (!reverse.has(edge.to)) reverse.set(edge.to, new Set())
      reverse.get(edge.to).add(edge.from)
    }
    const direct = [...(reverse.get(normalized) ?? [])].sort()
    const visited = new Set([normalized])
    const queue = direct.map((file) => ({ file, depth: 1 }))
    const transitive = []
    while (queue.length) {
      const current = queue.shift()
      if (visited.has(current.file) || current.depth > Math.min(Math.max(maxDepth, 1), 50)) continue
      visited.add(current.file)
      if (!direct.includes(current.file)) transitive.push({ path: current.file, depth: current.depth })
      for (const parent of reverse.get(current.file) ?? []) queue.push({ file: parent, depth: current.depth + 1 })
    }
    return {
      file: normalized,
      direct: direct.map((file) => ({ path: file, evidence: data.dependencies.edges.filter((edge) => edge.from === file && edge.to === normalized) })),
      transitive,
      note: 'Potential impact based only on reverse traversal of verified imports; this does not guarantee a runtime breakage.',
    }
  }

  function listModules() {
    const data = requireSnapshot()
    return { modules: data.modules.map((module) => ({ id: module.id, name: module.name, path: module.path, fileCount: module.files.length })), relationships: data.moduleEdges }
  }

  function getModule(moduleId) {
    const data = requireSnapshot()
    const module = data.modules.find((item) => item.id === moduleId || item.path === moduleId)
    if (!module) throw new Error('Module was not found in the indexed repository.')
    return {
      id: module.id,
      name: module.name,
      path: module.path,
      files: module.files.map((file) => ({ path: file.path, language: file.language, size: file.size })),
      relationships: data.moduleEdges.filter((edge) => edge.from === module.id || edge.to === module.id),
    }
  }

  async function getFile(filePath, startLine = 1, endLine = 120) {
    const data = requireSnapshot()
    const normalized = safeRelativePath(filePath)
    const descriptor = data.files.find((file) => file.path === normalized && file.kind === 'source')
    if (!descriptor) throw new Error('Source file was not found in the indexed repository.')
    const from = Math.max(1, Math.floor(startLine))
    const to = Math.min(Math.max(from, Math.floor(endLine)), from + 199)
    const absolute = await realpath(path.join(root, normalized))
    if (!absolute.startsWith(root + path.sep)) throw new Error('Resolved file path is outside the configured repository.')
    const content = await readFile(absolute, 'utf8')
    const lines = content.split(/\r?\n/)
    return { path: normalized, startLine: from, endLine: Math.min(to, lines.length), content: lines.slice(from - 1, to).map((line, index) => String(from + index).padStart(5, ' ') + '  ' + line).join('\n') }
  }

  return {
    refresh,
    getSummary,
    getFullStackArchitecture,
    queryArchitecture,
    searchCode,
    getSymbolContext,
    getFunctionCallGraph,
    getFunctionImpact,
    getDependencies,
    analyzeImpact,
    listModules,
    getModule,
    getFile,
  }
}

