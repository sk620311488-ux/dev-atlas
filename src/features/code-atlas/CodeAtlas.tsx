import { type ChangeEvent, useMemo, useRef, useState } from 'react'
import {
  buildRepositoryIndex,
  clearRepositoryIndex,
  loadRepositoryIndex,
  saveRepositoryIndex,
} from '../../lib/repositoryIndex.mjs'
import type { RepositoryIndex } from '../../lib/repositoryIndex.mjs'
import {
  buildSymbolIndex,
  clearSymbolIndex,
  loadSymbolIndex,
  saveSymbolIndex,
  MAX_SYMBOL_SOURCE_FILE_BYTES,
  MAX_SYMBOL_SOURCE_TOTAL_BYTES,
} from '../../lib/symbolIndex.mjs'
import type { SymbolIndex } from '../../lib/symbolIndex.mjs'
import {
  buildDependencyGraphFromCache,
  clearDependencyImportCache,
  extractDependencyImports,
  loadDependencyImportCache,
  mergeDependencyImportCache,
  saveDependencyImportCache,
} from '../../lib/dependencyGraph.mjs'
import type { DependencyGraph, DependencyImportFile } from '../../lib/dependencyGraph.mjs'
import {
  buildIncrementalScanPlan,
  clearIncrementalScanCache,
  loadIncrementalScanCache,
  mergeIncrementalSymbolCache,
  saveIncrementalScanCache,
} from '../../lib/incrementalScan.mjs'

type AtlasNode = {
  id: string
  title: string
  kind: 'module' | 'file' | 'service' | 'test'
  subtitle: string
  description: string
  x: number
  y: number
  parent?: string
  children?: string[]
}

const nodes: AtlasNode[] = [
  { id: 'app', title: 'Application', kind: 'module', subtitle: 'src/App.tsx', description: 'The application entry and workspace composition. In a real scan, this node will be derived from repository structure.', x: 70, y: 190, children: ['projects', 'knowledge', 'services', 'tests'] },
  { id: 'projects', title: 'Projects', kind: 'module', subtitle: 'Project workspace', description: 'Project creation, editing, listing and local persistence.', x: 390, y: 65, parent: 'app', children: ['project-card', 'project-storage'] },
  { id: 'knowledge', title: 'Knowledge Library', kind: 'module', subtitle: 'Notes and references', description: 'Technical notes and their links to workspace projects.', x: 390, y: 190, parent: 'app', children: ['knowledge-view'] },
  { id: 'services', title: 'Data & Storage', kind: 'service', subtitle: 'Local persistence', description: 'Browser storage and backup services used by workspace features.', x: 390, y: 315, parent: 'app', children: ['project-storage', 'backup'] },
  { id: 'tests', title: 'Quality Checks', kind: 'test', subtitle: 'Automated tests', description: 'Automated checks that help protect important workspace behaviour.', x: 390, y: 440, parent: 'app', children: ['storage-tests'] },
  { id: 'project-card', title: 'ProjectCard.tsx', kind: 'file', subtitle: 'Project UI', description: 'A visual representation of one project and its available actions.', x: 730, y: 35, parent: 'projects' },
  { id: 'project-storage', title: 'projectStorage.ts', kind: 'file', subtitle: 'Persistence layer', description: 'Loads and saves project records in the browser workspace.', x: 730, y: 145, parent: 'services' },
  { id: 'knowledge-view', title: 'KnowledgeLibrary.tsx', kind: 'file', subtitle: 'Knowledge UI', description: 'The screen for creating, searching and managing technical notes.', x: 730, y: 255, parent: 'knowledge' },
  { id: 'backup', title: 'workspaceBackup.ts', kind: 'file', subtitle: 'Import / export', description: 'Validates and restores portable workspace backups.', x: 730, y: 365, parent: 'services' },
  { id: 'storage-tests', title: 'storage tests', kind: 'test', subtitle: 'Regression coverage', description: 'Checks storage behaviour, including malformed and unavailable data.', x: 730, y: 475, parent: 'tests' },
]

const colors: Record<AtlasNode['kind'], string> = {
  module: '#c9f36b',
  file: '#9bc5f5',
  service: '#c1a8ee',
  test: '#f1c27d',
}

export function CodeAtlas() {
  const [selectedId, setSelectedId] = useState('app')
  const [query, setQuery] = useState('')
  const [scale, setScale] = useState(1)
  const [expanded, setExpanded] = useState(true)
  const [repository, setRepository] = useState<RepositoryIndex | null>(() => loadRepositoryIndex())
  const [symbols, setSymbols] = useState<SymbolIndex | null>(() => loadSymbolIndex())
  const [selectedSymbolId, setSelectedSymbolId] = useState<string | null>(null)
  const [isIndexingSymbols, setIsIndexingSymbols] = useState(false)
  const [importMessage, setImportMessage] = useState('')
  const [forceFullRescan, setForceFullRescan] = useState(false)
  const [dependencies, setDependencies] = useState<DependencyGraph>(() => buildDependencyGraphFromCache(loadDependencyImportCache()))
  const [selectedDependencyId, setSelectedDependencyId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const selected = nodes.find((node) => node.id === selectedId) ?? nodes[0]
  const visibleNodes = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return nodes
    const matching = nodes.filter((node) => [node.title, node.subtitle, node.kind].join(' ').toLowerCase().includes(normalized))
    const related = new Set(matching.map((node) => node.id))
    matching.forEach((node) => { if (node.parent) related.add(node.parent) })
    return nodes.filter((node) => related.has(node.id))
  }, [query])
  const visibleIds = new Set(visibleNodes.map((node) => node.id))
  const connections = nodes.filter((node) => node.parent && visibleIds.has(node.id) && visibleIds.has(node.parent))
  const filteredRepositoryFiles = useMemo(() => {
    if (!repository) return []
    const normalized = query.trim().toLowerCase()
    if (!normalized) return repository.files
    return repository.files.filter((file) => [file.path, file.name, file.language, file.kind].join(' ').toLowerCase().includes(normalized))
  }, [repository, query])
  const filteredSymbols = useMemo(() => {
    if (!symbols) return []
    const normalized = query.trim().toLowerCase()
    if (!normalized) return symbols.symbols
    return symbols.symbols.filter((symbol) => [symbol.name, symbol.kind, symbol.path, symbol.language, symbol.signature].join(' ').toLowerCase().includes(normalized))
  }, [symbols, query])
  const selectedSymbol = symbols?.symbols.find((symbol) => symbol.id === selectedSymbolId) ?? null
  const [selectedGraphPath, setSelectedGraphPath] = useState<string | null>(null)
  const realGraph = useMemo(() => {
    const files = (repository?.files ?? []).filter((file) => file.kind === 'source').slice(0, 120)
    const positions = new Map(files.map((file, index) => [file.path, {
      x: 55 + (index % 3) * 350,
      y: 58 + Math.floor(index / 3) * 126,
    }]))
    const paths = new Set(files.map((file) => file.path))
    const edges = dependencies.edges.filter((edge) => paths.has(edge.from) && paths.has(edge.to)).slice(0, 250)
    return {
      files,
      positions,
      edges,
      width: 1100,
      height: Math.max(430, Math.ceil(files.length / 3) * 126 + 70),
    }
  }, [repository, dependencies])
  const visibleGraphFiles = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return realGraph.files
    return realGraph.files.filter((file) => [file.path, file.name, file.language].join(' ').toLowerCase().includes(normalized))
  }, [realGraph, query])
  const visibleGraphPaths = new Set(visibleGraphFiles.map((file) => file.path))
  const visibleGraphEdges = realGraph.edges.filter((edge) => visibleGraphPaths.has(edge.from) && visibleGraphPaths.has(edge.to))
  const selectedGraphNode = realGraph.files.find((file) => file.path === selectedGraphPath) ?? realGraph.files[0] ?? null
  const selectedGraphLinks = selectedGraphNode
    ? realGraph.edges.filter((edge) => edge.from === selectedGraphNode.path || edge.to === selectedGraphNode.path)
    : []

  function openFilePicker(mode: 'folder' | 'files') {
    const input = fileInputRef.current
    if (!input) return
    if (mode === 'folder') {
      input.setAttribute('webkitdirectory', '')
      input.setAttribute('directory', '')
    } else {
      input.removeAttribute('webkitdirectory')
      input.removeAttribute('directory')
    }
    input.click()
  }

  async function handleRepositorySelection(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.currentTarget.files ?? [])
    const forceRescan = forceFullRescan
    setForceFullRescan(false)
    const index = buildRepositoryIndex(selectedFiles)
    event.currentTarget.value = ''

    if (index.files.length === 0) {
      setImportMessage('No supported Dart or Python source files or project manifests were found.')
      return
    }

    setRepository(index)
    setSymbols(null)
    setSelectedSymbolId(null)
    const indexSaved = saveRepositoryIndex(index)
    setIsIndexingSymbols(true)
    setImportMessage('Comparing local file metadata and preparing an incremental scan…')

    try {
      const selectedByPath = new Map(selectedFiles.map((file) => [
        (file.webkitRelativePath || file.name).replace(/\\/g, '/').replace(/^\.\//, ''),
        file,
      ]))
      const sourceDescriptors = index.files
        .filter((file) => file.kind === 'source')
        .map((file) => {
          const selected = selectedByPath.get(file.path)
          return selected ? {
            path: file.path,
            language: file.language as 'dart' | 'python',
            size: selected.size,
            lastModified: selected.lastModified,
          } : null
        })
        .filter((file): file is NonNullable<typeof file> => file !== null)
      const previousCache = loadIncrementalScanCache()
      const previousDependencyCache = loadDependencyImportCache()
      const plan = buildIncrementalScanPlan(previousCache, sourceDescriptors, forceRescan)
      const dependencyPlan = buildIncrementalScanPlan(previousDependencyCache, sourceDescriptors, forceRescan)
      const descriptorsToScan = new Map(
        [...plan.newFiles, ...plan.changedFiles, ...dependencyPlan.newFiles, ...dependencyPlan.changedFiles].map((file) => [file.path, file]),
      )
      const scannedFiles: Array<{
        path: string
        language: 'dart' | 'python'
        size: number
        lastModified: number
        symbols: ReturnType<typeof buildSymbolIndex>['symbols']
        imports: NonNullable<ReturnType<typeof extractDependencyImports>>['imports']
      }> = []
      let totalBytes = 0
      let skippedSourceFiles = 0

      for (const descriptor of descriptorsToScan.values()) {
        const file = selectedByPath.get(descriptor.path)
        if (!file) { skippedSourceFiles += 1; continue }
        if (file.size > MAX_SYMBOL_SOURCE_FILE_BYTES || totalBytes + file.size > MAX_SYMBOL_SOURCE_TOTAL_BYTES) {
          skippedSourceFiles += 1
          continue
        }
        try {
          const content = await file.text()
          totalBytes += file.size
          const sourceFile = { path: descriptor.path, language: descriptor.language, content }
          const result = buildSymbolIndex([sourceFile])
          const dependencyImports = extractDependencyImports(sourceFile)
          scannedFiles.push({ ...descriptor, symbols: result.symbols, imports: dependencyImports?.imports ?? [] })
        } catch {
          skippedSourceFiles += 1
          // Keep the file metadata, but do not retain stale symbols for an unreadable changed file.
        }
      }

      const symbolResult = mergeIncrementalSymbolCache(previousCache, plan, scannedFiles)
      const dependencyCache = mergeDependencyImportCache(previousDependencyCache, dependencyPlan, scannedFiles as DependencyImportFile[])
      const manifest = selectedFiles.find((file) => (file.webkitRelativePath || file.name).split('/').at(-1)?.toLowerCase() === 'pubspec.yaml')
      let packageName = ''
      if (manifest && manifest.size <= 1024 * 1024) {
        try { packageName = (await manifest.text()).match(/^name:\s*([A-Za-z0-9_]+)/m)?.[1] ?? '' } catch { /* optional manifest metadata */ }
      }
      const dependencyResult = buildDependencyGraphFromCache(dependencyCache, { packageName })
      symbolResult.summary.skippedFiles = skippedSourceFiles
      setSymbols(symbolResult)
      setSelectedSymbolId(symbolResult.symbols[0]?.id ?? null)
      const cacheSaved = saveIncrementalScanCache(symbolResult)
      const dependencyCacheSaved = saveDependencyImportCache(dependencyCache)
      const symbolsSaved = saveSymbolIndex(symbolResult)
      setDependencies(dependencyResult)
      setSelectedDependencyId(dependencyResult.edges[0]?.id ?? null)
      const scanLabel = forceRescan ? 'Full rescan' : 'Incremental scan'
      setImportMessage(
        `${scanLabel}: ${plan.newFiles.length} new, ${plan.changedFiles.length} changed, ${plan.unchangedFiles.length} unchanged, and ${plan.deletedFiles.length} deleted source files; dependency cache ${dependencyPlan.newFiles.length} new, ${dependencyPlan.changedFiles.length} changed, ${dependencyPlan.unchangedFiles.length} unchanged, ${dependencyPlan.deletedFiles.length} deleted. Analysed ${symbolResult.summary.scannedFiles} files (${(symbolResult.summary.scannedBytes / 1024).toFixed(1)} KB); ${symbolResult.summary.totalSymbols} symbols and ${dependencyResult.summary.verifiedEdges} verified dependency edges are now indexed. ${skippedSourceFiles ? `${skippedSourceFiles} files were skipped by the safety/read limits. ` : ''}${!indexSaved || !cacheSaved || !dependencyCacheSaved || !symbolsSaved ? 'Browser storage could not save all metadata.' : ''} Source contents remain local and are not stored.`,
      )
    } finally {
      setIsIndexingSymbols(false)
    }
  }

  function removeRepositoryIndex() {
    const removedIndex = clearRepositoryIndex()
    const removedSymbols = clearSymbolIndex()
    const removedScanCache = clearIncrementalScanCache()
    const removedDependencyCache = clearDependencyImportCache()
    setRepository(null)
    setSymbols(null)
    setSelectedSymbolId(null)
    setImportMessage(
      removedIndex && removedSymbols && removedScanCache && removedDependencyCache
        ? 'The saved repository and symbol indexes were removed. Your original files were not changed.'
        : 'The indexes were cleared from this view, but browser storage did not confirm every deletion.',
    )
  }

  return (
    <section className="code-atlas">
      <div className="code-atlas-heading">
        <div>
          <div className="code-atlas-kicker">CODE ATLAS / CANVAS PREVIEW</div>
          <h2>Explore how software fits together.</h2>
          <p>Import a Flutter/Dart or Python project to build a local file, symbol, and evidence-backed dependency index.</p>
        </div>
        <span className="demo-indicator"><i /> {repository ? 'LIVE REPOSITORY GRAPH' : 'CANVAS DEMO'}</span>
      </div>

      <section className="repository-import" aria-labelledby="repository-import-title">
        <div className="repository-import-heading">
          <div>
            <h3 id="repository-import-title">Repository import</h3>
            <p>Choose a project folder on desktop, or select multiple source files. Selected source files are analysed locally; their contents are not uploaded or saved.</p>
          </div>
          <div className="repository-import-actions">
            <button type="button" onClick={() => { setForceFullRescan(false); openFilePicker('folder') }}>Choose folder</button>
            <button type="button" onClick={() => { setForceFullRescan(false); openFilePicker('files') }}>Choose files</button>
            <button type="button" onClick={() => { setForceFullRescan(true); openFilePicker('folder') }}>Full rescan</button>
          </div>
        </div>
        <input ref={fileInputRef} className="repository-file-input" type="file" multiple onChange={handleRepositorySelection} aria-label="Choose repository files" />
        {importMessage && <p className="repository-import-message" role="status">{importMessage}</p>}
        {repository && (
          <div className="repository-index">
            <div className="repository-index-heading">
              <div><strong>{repository.repositoryName}</strong><span>{repository.projectType.toUpperCase()} PROJECT · INDEXED {new Date(repository.indexedAt).toLocaleString()}</span></div>
              <button type="button" className="repository-clear-button" onClick={removeRepositoryIndex}>Remove index</button>
            </div>
            <div className="repository-index-stats">
              <span><strong>{repository.summary.totalFiles}</strong> indexed files</span>
              <span><strong>{repository.summary.dartFiles}</strong> Dart</span>
              <span><strong>{repository.summary.pythonFiles}</strong> Python</span>
              <span><strong>{repository.summary.manifestFiles}</strong> manifests</span>
            </div>
            <div className="repository-symbol-panel">
              <div className="repository-symbol-heading">
                <strong>Symbol index</strong>
                <span>{isIndexingSymbols ? 'SCANNING LOCALLY…' : `${symbols?.summary.totalSymbols ?? 0} DECLARATIONS`}</span>
              </div>
              {symbols?.summary.skippedFiles ? <p className="repository-import-message">{symbols.summary.skippedFiles} source files were skipped by the local size/read limits.</p> : null}
              {symbols && <p className="repository-empty">Indexed symbols are reused for unchanged files. Choose the same folder again to check for changes.</p>}
              {symbols?.summary.truncated ? <p className="repository-import-message">The 10,000-symbol safety limit was reached. Results may be incomplete.</p> : null}
              {symbols && symbols.summary.totalSymbols > 0 ? (
                <div className="repository-symbol-list">
                  {filteredSymbols.slice(0, 200).map((symbol) => (
                    <button type="button" key={symbol.id} className={`repository-symbol-row${selectedSymbolId === symbol.id ? ' selected' : ''}`} onClick={() => setSelectedSymbolId(symbol.id)}>
                      <span className={`repository-symbol-kind ${symbol.kind}`}>{symbol.kind}</span>
                      <strong>{symbol.name}</strong>
                      <span className="repository-symbol-location">{symbol.path}:{symbol.line}</span>
                    </button>
                  ))}
                  {filteredSymbols.length === 0 && <p className="repository-empty">No symbols match this search.</p>}
                  {filteredSymbols.length > 200 && <p className="repository-empty">Showing 200 of {filteredSymbols.length} symbols. Refine your search.</p>}
                </div>
              ) : (
                <p className="repository-empty">{isIndexingSymbols ? 'Reading selected source files…' : 'No declaration candidates found in the selected source files. This first-pass recogniser may miss complex or multiline declarations.'}</p>
              )}
              {selectedSymbol && (
                <div className="repository-symbol-detail">
                  <strong>{selectedSymbol.name}</strong>
                  <code>{selectedSymbol.signature}</code>
                  <span>{selectedSymbol.language.toUpperCase()} · {selectedSymbol.path}:{selectedSymbol.line}</span>
                </div>
              )}
              <section className="dependency-graph-panel" aria-labelledby="dependency-graph-title">
                <div className="dependency-graph-heading">
                  <div><strong id="dependency-graph-title">Verified dependency graph</strong><span>{dependencies.summary.verifiedEdges} VERIFIED CONNECTIONS</span></div>
                  <span>{dependencies.summary.unresolvedImports} unresolved</span>
                </div>
                <p className="repository-empty">Connections are created only when an explicit import/export/part directive resolves to another selected source file. Unresolved or external imports are not drawn as verified edges.</p>
                {dependencies.edges.length ? (
                  <div className="dependency-edge-list">
                    {dependencies.edges.filter((edge) => !query.trim() || [edge.from, edge.to, edge.statement].join(' ').toLowerCase().includes(query.trim().toLowerCase())).slice(0, 150).map((edge) => (
                      <button type="button" key={edge.id} className={`dependency-edge-row${selectedDependencyId === edge.id ? ' selected' : ''}`} onClick={() => setSelectedDependencyId(edge.id)}>
                        <span className="dependency-edge-file">{edge.from}</span>
                        <span className="dependency-edge-arrow" aria-label="imports">→</span>
                        <span className="dependency-edge-file">{edge.to}</span>
                        <span className="dependency-edge-evidence">:{edge.line} · {edge.kind}</span>
                      </button>
                    ))}
                    {dependencies.edges.length > 150 && <p className="repository-empty">Showing up to 150 verified edges. Refine the search to narrow the graph.</p>}
                  </div>
                ) : <p className="repository-empty">No verified internal dependencies found yet. Import the complete project folder for the best results.</p>}
                {dependencies.edges.find((edge) => edge.id === selectedDependencyId) && (() => {
                  const edge = dependencies.edges.find((item) => item.id === selectedDependencyId)!
                  return <div className="dependency-edge-detail"><strong>{edge.from} → {edge.to}</strong><code>{edge.statement}</code><span>Verified from {edge.evidence.path}:{edge.evidence.line} · {edge.language.toUpperCase()}</span></div>
                })()}
                {selectedSymbol && (() => {
                  const related = dependencies.edges.filter((edge) => edge.from === selectedSymbol.path || edge.to === selectedSymbol.path)
                  return <div className="dependency-symbol-links"><strong>Dependencies for {selectedSymbol.path}</strong>{related.length ? related.map((edge) => <button type="button" key={edge.id} onClick={() => setSelectedDependencyId(edge.id)}>{edge.from === selectedSymbol.path ? `imports → ${edge.to}` : `imported by ← ${edge.from}`} · line {edge.line}</button>) : <span>No verified file dependencies are linked to this symbol's file.</span>}</div>
                })()}
                {dependencies.unresolved.length > 0 && <details className="dependency-unresolved"><summary>{dependencies.unresolved.length} unresolved imports (not drawn as verified)</summary>{dependencies.unresolved.slice(0, 80).map((item, index) => <p key={`${item.from}:${item.line}:${index}`}>{item.from}:{item.line} → {item.specifier} <span>{item.reason}</span></p>)}</details>}
              </section>
              <p className="repository-privacy-note">Declaration extraction is line-based and heuristic, not a complete compiler parser. Dependency edges are based on explicit directives and selected-file path resolution; source text is not persisted or uploaded.</p>
            </div>
            {repository.summary.truncated && <p className="repository-import-message">The file index reached its 5,000-file safety limit. Import a smaller project or a focused folder.</p>}
            <div className="repository-file-list" aria-label="Indexed repository files">
              {filteredRepositoryFiles.slice(0, 250).map((file) => (
                <div className="repository-file-row" key={file.path}>
                  <span className={`repository-file-badge ${file.language}`}>{file.language === 'config' ? 'CFG' : file.language.toUpperCase()}</span>
                  <span className="repository-file-path" title={file.path}>{file.path}</span>
                  <span className="repository-file-size">{file.size.toLocaleString()} B</span>
                </div>
              ))}
              {filteredRepositoryFiles.length === 0 && <p className="repository-empty">No indexed files match this search.</p>}
              {filteredRepositoryFiles.length > 250 && <p className="repository-empty">Showing 250 of {filteredRepositoryFiles.length} matching files. Refine the search to narrow the list.</p>}
            </div>
            <p className="repository-privacy-note">Local metadata only · Source contents are not read, uploaded, or sent to AI.</p>
          </div>
        )}
      </section>

      <div className="atlas-workbench">
        <div className="atlas-toolbar">
          <label className="atlas-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={repository ? "Find a source file..." : "Find a sample module, file or test..."} aria-label="Search Code Atlas nodes and indexed files" /></label>
          <div className="atlas-tools">
            <button type="button" onClick={() => setScale((value) => Math.max(0.7, Number((value - 0.1).toFixed(1))))} aria-label="Zoom out">−</button>
            <span>{Math.round(scale * 100)}%</span>
            <button type="button" onClick={() => setScale((value) => Math.min(1.4, Number((value + 0.1).toFixed(1))))} aria-label="Zoom in">＋</button>
            <button type="button" onClick={() => { setScale(1); setQuery(''); setSelectedId('app'); setSelectedGraphPath(realGraph.files[0]?.path ?? null) }}>Reset</button>
          </div>
        </div>

        {repository ? (
          <>
            <div className="atlas-real-graph-status">
              <strong>LIVE REPOSITORY GRAPH</strong>
              <span>{realGraph.files.length} source files · {visibleGraphEdges.length} verified connections shown</span>
              {repository.summary.totalFiles > 120 && <span>Canvas limit: first 120 source files</span>}
              {realGraph.edges.length >= 250 && <span>Connection display limit: 250 edges</span>}
            </div>
            <div className="atlas-canvas-wrap">
              <div className="atlas-canvas" style={{ width: realGraph.width, height: realGraph.height, transform: `scale(${scale})` }}>
                <div className="atlas-lane-label" style={{ left: 55 }}>SELECTED SOURCE FILES</div>
                <svg className="atlas-wires" style={{ width: realGraph.width, height: realGraph.height }} viewBox={`0 0 ${realGraph.width} ${realGraph.height}`} aria-label="Verified file dependency connections">
                  {visibleGraphEdges.map((edge) => {
                    const from = realGraph.positions.get(edge.from)!
                    const to = realGraph.positions.get(edge.to)!
                    const x1 = from.x + 235
                    const y1 = from.y + 37
                    const x2 = to.x
                    const y2 = to.y + 37
                    return <path key={edge.id} d={`M ${x1} ${y1} C ${x1 + 65} ${y1}, ${x2 - 65} ${y2}, ${x2} ${y2}`} className={selectedGraphNode?.path === edge.from || selectedGraphNode?.path === edge.to ? 'atlas-wire active' : 'atlas-wire'} />
                  })}
                </svg>
                {visibleGraphFiles.map((file) => {
                  const position = realGraph.positions.get(file.path)!
                  const outgoing = realGraph.edges.filter((edge) => edge.from === file.path).length
                  const incoming = realGraph.edges.filter((edge) => edge.to === file.path).length
                  return (
                    <button type="button" key={file.path} className={`atlas-node atlas-node-file atlas-node-real${selectedGraphNode?.path === file.path ? ' selected' : ''}`}
                      style={{ left: position.x, top: position.y, borderLeftColor: file.language === 'dart' ? '#78a9e7' : '#d6ad64' }}
                      onClick={() => setSelectedGraphPath(file.path)} aria-pressed={selectedGraphNode?.path === file.path}>
                      <span className="atlas-node-type">{file.language} · source file</span>
                      <strong title={file.path}>{file.name}</strong>
                      <small title={file.path}>{file.path}</small>
                      <span className="atlas-node-count">{outgoing} outgoing · {incoming} incoming</span>
                    </button>
                  )
                })}
                {visibleGraphFiles.length === 0 && <div className="atlas-no-results">No source files match this search.</div>}
              </div>
            </div>
            <div className="atlas-legend">
              <span><i style={{ background: '#78a9e7' }} />Dart file</span>
              <span><i style={{ background: '#d6ad64' }} />Python file</span>
              <span className="atlas-legend-line"><i />verified import / export / part</span>
            </div>
          </>
        ) : (
          <>
            <div className="atlas-real-graph-status"><strong>DEMO DATA</strong><span>Import a repository to replace these sample nodes with its real file graph.</span></div>
            <div className="atlas-canvas-wrap">
              <div className="atlas-canvas" style={{ transform: `scale(${scale})` }}>
                <div className="atlas-lane-label" style={{ left: 75 }}>APPLICATION</div>
                <div className="atlas-lane-label" style={{ left: 395 }}>FEATURES & SERVICES</div>
                <div className="atlas-lane-label" style={{ left: 735 }}>IMPLEMENTATION</div>
                <svg className="atlas-wires" viewBox="0 0 1040 570" aria-hidden="true">
                  {connections.map((node) => {
                    const parent = nodes.find((item) => item.id === node.parent)!
                    const x1 = parent.x + 235, y1 = parent.y + 37, x2 = node.x, y2 = node.y + 37
                    return <path key={node.id} d={`M ${x1} ${y1} C ${x1 + 75} ${y1}, ${x2 - 75} ${y2}, ${x2} ${y2}`} className={selectedId === node.id || selectedId === parent.id ? 'atlas-wire active' : 'atlas-wire'} />
                  })}
                </svg>
                {visibleNodes.map((node) => (
                  <button type="button" key={node.id} className={`atlas-node atlas-node-${node.kind}${selectedId === node.id ? ' selected' : ''}`}
                    style={{ left: node.x, top: node.y, borderLeftColor: colors[node.kind] }}
                    onClick={() => { setSelectedId(node.id); setExpanded(true) }} aria-pressed={selectedId === node.id}>
                    <span className="atlas-node-type">{node.kind}</span><strong>{node.title}</strong><small>{node.subtitle}</small>
                    {node.children && <span className="atlas-node-count">{node.children.length} connected areas</span>}
                  </button>
                ))}
                {visibleNodes.length === 0 && <div className="atlas-no-results">No matching sample nodes found.</div>}
              </div>
            </div>
            <div className="atlas-legend">
              {(['module', 'file', 'service', 'test'] as const).map((kind) => <span key={kind}><i style={{ background: colors[kind] }} />{kind}</span>)}
              <span className="atlas-legend-line"><i />sample relationship</span>
            </div>
          </>
        )}
      </div>

      {repository ? (
        <aside className="atlas-inspector">
          <div className="atlas-inspector-top">
            <div><span>INSPECTOR / REAL SOURCE FILE</span><h3>{selectedGraphNode?.name ?? 'No source file selected'}</h3></div>
            <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>{expanded ? 'Hide details' : 'Show details'}</button>
          </div>
          {expanded && selectedGraphNode && <>
            <p>{selectedGraphNode.path}</p>
            <div className="atlas-inspector-meta"><span>LANGUAGE</span><strong>{selectedGraphNode.language}</strong><span>FILE SIZE</span><strong>{selectedGraphNode.size.toLocaleString()} bytes</strong></div>
            <div className="atlas-related"><span>VERIFIED CONNECTIONS</span>
              {selectedGraphLinks.length ? selectedGraphLinks.map((edge) => <button type="button" key={edge.id} onClick={() => setSelectedGraphPath(edge.from === selectedGraphNode.path ? edge.to : edge.from)}>{edge.from === selectedGraphNode.path ? 'imports → ' + edge.to : 'imported by ← ' + edge.from} · line {edge.line}</button>) : <div><span>No verified internal dependencies for this file.</span></div>}
            </div>
          </>}
        </aside>
      ) : (
        <aside className="atlas-inspector">
          <div className="atlas-inspector-top">
            <div><span>INSPECTOR / SAMPLE CANVAS</span><h3>{selected.title}</h3></div>
            <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>{expanded ? 'Hide details' : 'Show details'}</button>
          </div>
          {expanded && <>
            <p>{selected.description}</p>
            <div className="atlas-inspector-meta"><span>TYPE</span><strong>{selected.kind}</strong><span>LOCATION</span><strong>{selected.subtitle}</strong></div>
            {selected.parent && <div className="atlas-related"><span>CONNECTED TO</span><button type="button" onClick={() => setSelectedId(selected.parent!)}>{nodes.find((node) => node.id === selected.parent)?.title} ↗</button></div>}
            {selected.children && <div className="atlas-related"><span>CONTAINS / CONNECTS TO</span><div>{selected.children.map((id) => <button key={id} type="button" onClick={() => setSelectedId(id)}>{nodes.find((node) => node.id === id)?.title} ↗</button>)}</div></div>}
          </>}
        </aside>
      )}
      <p className="atlas-footnote">{repository ? "The canvas now displays selected repository source files and only verified internal dependency edges. Unresolved/external imports remain separate. File and edge display caps may hide additional items; dependency resolution is first-pass heuristic." : "Imported file and symbol indexes are real local analysis results. The canvas currently shows sample data until a repository is imported."} Source text stays local and is not uploaded or persisted.</p>
    </section>
  )
}
