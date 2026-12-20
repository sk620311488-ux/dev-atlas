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
import { importPublicGitHubRepository } from '../../lib/githubRepository.mjs'
import { parseExternalDependencies, loadExternalDependencies, saveExternalDependencies, clearExternalDependencies } from '../../lib/externalDependencies.mjs'
import type { ExternalDependency } from '../../lib/externalDependencies.mjs'
import { buildHierarchicalGraph } from '../../lib/hierarchicalGraph.mjs'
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


function blueprintPosition(index: number) {
  return { x: 36 + (index % 3) * 410, y: 36 + Math.floor(index / 3) * 210 }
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
  const [githubUrl, setGithubUrl] = useState('')
  const [githubBranch, setGithubBranch] = useState('')
  const [isImportingGitHub, setIsImportingGitHub] = useState(false)
  const [externalDependencies, setExternalDependencies] = useState<ExternalDependency[]>(() => loadExternalDependencies())
  const [forceFullRescan, setForceFullRescan] = useState(false)
  const [dependencies, setDependencies] = useState<DependencyGraph>(() => buildDependencyGraphFromCache(loadDependencyImportCache()))
  const [selectedDependencyId, setSelectedDependencyId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const selected = nodes.find((node) => node.id === selectedId) ?? nodes[0]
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
  const [graphView, setGraphView] = useState<'modules' | 'files'>('modules')
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null)
  const hierarchy = useMemo(() => buildHierarchicalGraph(repository?.files ?? [], dependencies.edges), [repository, dependencies])
  const activeModule = hierarchy.modules.find((module) => module.id === activeModuleId) ?? null
  const selectedFileModule = selectedGraphPath ? hierarchy.fileModule[selectedGraphPath] : undefined
  const selectedFileCrossModules = selectedGraphPath ? dependencies.edges
    .filter((edge) => edge.from === selectedGraphPath || edge.to === selectedGraphPath)
    .map((edge) => {
      const otherPath = edge.from === selectedGraphPath ? edge.to : edge.from
      return { id: edge.id, targetModule: hierarchy.fileModule[otherPath], otherPath, line: edge.line }
    })
    .filter((edge) => edge.targetModule && edge.targetModule !== selectedFileModule) : []
  const selectedGraphNode = repository?.files.find((file) => file.path === selectedGraphPath) ?? null
  const selectedGraphLinks = selectedGraphPath
    ? dependencies.edges.filter((edge) => edge.from === selectedGraphPath || edge.to === selectedGraphPath)
    : []

  const visibleModules = hierarchy.modules.filter((module) => !query.trim() || module.path.toLowerCase().includes(query.toLowerCase()) || module.files.some((file) => file.path.toLowerCase().includes(query.toLowerCase()))).slice(0, 90)
  const moduleGraphNodes = visibleModules.map((module, index) => ({ ...module, ...blueprintPosition(index) }))
  const moduleGraphNodeIds = new Set(moduleGraphNodes.map((module) => module.id))
  const moduleGraphEdges = hierarchy.edges.filter((edge) => moduleGraphNodeIds.has(edge.from) && moduleGraphNodeIds.has(edge.to))
  const moduleGraphHeight = Math.max(390, Math.ceil(moduleGraphNodes.length / 3) * 210 + 70)
  const visibleFiles = (activeModule?.files ?? []).filter((file) => !query.trim() || file.path.toLowerCase().includes(query.toLowerCase())).slice(0, 90)
  const fileGraphNodes = visibleFiles.map((file, index) => ({ ...file, ...blueprintPosition(index) }))
  const fileGraphNodePaths = new Set(fileGraphNodes.map((file) => file.path))
  const fileGraphEdges = dependencies.edges.filter((edge) => fileGraphNodePaths.has(edge.from) && fileGraphNodePaths.has(edge.to))
  const fileGraphHeight = Math.max(390, Math.ceil(fileGraphNodes.length / 3) * 210 + 70)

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

  async function handleRepositorySelection(event: ChangeEvent<HTMLInputElement>, repositoryLabel?: string) {
    const selectedFiles = Array.from(event.currentTarget.files ?? [])
    const forceRescan = forceFullRescan
    setForceFullRescan(false)
    const index = buildRepositoryIndex(selectedFiles)
    if (repositoryLabel) index.repositoryName = repositoryLabel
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
        ((file as File & { relativePath?: string }).relativePath || file.webkitRelativePath || file.name).replace(/\\/g, '/').replace(/^\.\//, ''),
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
      const manifest = selectedFiles.find((file) => ((file as File & { relativePath?: string }).relativePath || file.webkitRelativePath || file.name).split('/').at(-1)?.toLowerCase() === 'pubspec.yaml')
      let packageName = ''
      if (manifest && manifest.size <= 1024 * 1024) {
        try { packageName = (await manifest.text()).match(/^name:\s*([A-Za-z0-9_]+)/m)?.[1] ?? '' } catch { /* optional manifest metadata */ }
      }
      dependencyCache.packageName = packageName
      const dependencyResult = buildDependencyGraphFromCache(dependencyCache, { packageName })
      const manifestContents = await Promise.all(selectedFiles
        .filter((file) => ['pubspec.yaml', 'requirements.txt', 'pyproject.toml', 'pipfile', 'setup.py', 'setup.cfg'].includes(((file as File & { relativePath?: string }).relativePath || file.webkitRelativePath || file.name).split('/').at(-1)?.toLowerCase() ?? ''))
        .map(async (file) => ({ name: ((file as File & { relativePath?: string }).relativePath || file.webkitRelativePath || file.name).split('/').at(-1), path: (file as File & { relativePath?: string }).relativePath || file.webkitRelativePath || file.name, content: file.size <= 1024 * 1024 ? await file.text() : '' })))
      const externalResult = parseExternalDependencies(manifestContents)
      setExternalDependencies(externalResult.dependencies)
      saveExternalDependencies(externalResult.dependencies)
      setGraphView('modules')
      setActiveModuleId(null)
      setSelectedGraphPath(null)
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

  async function importFromGitHub() {
    setIsImportingGitHub(true)
    setImportMessage('Connecting to GitHub and reading the selected public repository…')
    try {
      const imported = await importPublicGitHubRepository(githubUrl, { branch: githubBranch })
      setGithubUrl('https://github.com/' + imported.repository)
      setGithubBranch(imported.branch)
      await handleRepositorySelection({ currentTarget: { files: imported.files, value: '' } } as unknown as ChangeEvent<HTMLInputElement>, imported.repository)
      setImportMessage((current) => current + ` GitHub: ${imported.repository} · branch ${imported.branch}. Downloaded ${imported.files.length}/${imported.candidateCount} supported files.${imported.skipped ? ` ${imported.skipped} files could not be fetched or exceeded safety limits.` : ''}${imported.truncated ? ' The GitHub tree exceeded the file index cap.' : ''}`)
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : 'GitHub import failed. Please try again.')
    } finally {
      setIsImportingGitHub(false)
    }
  }

  function removeRepositoryIndex() {
    const removedIndex = clearRepositoryIndex()
    const removedSymbols = clearSymbolIndex()
    const removedScanCache = clearIncrementalScanCache()
    const removedDependencyCache = clearDependencyImportCache()
    const removedExternalDependencies = clearExternalDependencies()
    setExternalDependencies([])
    setRepository(null)
    setSymbols(null)
    setSelectedSymbolId(null)
    setImportMessage(
      removedIndex && removedSymbols && removedScanCache && removedDependencyCache && removedExternalDependencies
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
        <div className="github-import-panel">
          <div><h3>Import from GitHub</h3><p>Import a public repository directly by URL. Source files are fetched into this browser for local analysis; no GitHub token is requested.</p></div>
          <div className="github-import-fields">
            <input value={githubUrl} onChange={(event) => setGithubUrl(event.target.value)} placeholder="https://github.com/owner/repository" aria-label="GitHub repository URL" />
            <input value={githubBranch} onChange={(event) => setGithubBranch(event.target.value)} placeholder="Branch (optional; default branch if blank)" aria-label="GitHub branch" />
            <button type="button" onClick={importFromGitHub} disabled={isImportingGitHub || !githubUrl.trim()}>{isImportingGitHub ? 'Importing…' : 'Import GitHub repo'}</button>
          </div>
          <p className="github-import-note">Public repositories only in this first release · GitHub API rate limits apply · private-repository OAuth is not included.</p>
        </div>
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
              <section className="external-dependency-panel" aria-labelledby="external-dependency-title">
                <div className="dependency-graph-heading"><div><strong id="external-dependency-title">External Dependency Intelligence</strong><span>{externalDependencies.length} DECLARED PACKAGES</span></div></div>
                <p className="repository-empty">Read from project manifests. These are declared packages, not proof that every package is installed or currently used.</p>
                {externalDependencies.length ? <div className="external-dependency-list">{externalDependencies.slice(0, 120).map((item) => <div className="external-dependency-row" key={item.id}><span className={`external-dependency-badge ${item.ecosystem}`}>{item.ecosystem}</span><strong>{item.name}</strong><code>{item.version}</code><small>{item.source}</small></div>)}</div> : <p className="repository-empty">No supported dependency declarations found in the selected manifests.</p>}
              </section>
              <p className="repository-privacy-note">Declaration extraction is line-based and heuristic, not a complete compiler parser. Dependency edges are based on explicit directives and selected-file path resolution; external package declarations are read from manifests. Source text is not persisted or uploaded.</p>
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
          <label className="atlas-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={repository ? "Find a module or file..." : "Find a sample module, file or test..."} aria-label="Search Code Atlas modules and files" /></label>
          <div className="atlas-tools">
            <button type="button" onClick={() => setScale((value) => Math.max(0.7, Number((value - 0.1).toFixed(1))))} aria-label="Zoom out">−</button>
            <span>{Math.round(scale * 100)}%</span>
            <button type="button" onClick={() => setScale((value) => Math.min(1.4, Number((value + 0.1).toFixed(1))))} aria-label="Zoom in">＋</button>
            <button type="button" onClick={() => { setScale(1); setQuery(''); setGraphView('modules'); setActiveModuleId(null); setSelectedGraphPath(null); setSelectedId('app') }}>Reset</button>
          </div>
        </div>
        {repository ? (
          <>
            <div className="atlas-real-graph-status">
              <strong>LIVE HIERARCHICAL GRAPH</strong>
              <span>{hierarchy.modules.length} modules · {repository.summary.dartFiles + repository.summary.pythonFiles} source files · {dependencies.edges.length} verified file connections</span>
              {graphView === 'files' && activeModule ? <span>MODULE / {activeModule.path}</span> : <span>PROJECT / MODULE OVERVIEW</span>}
            </div>
            <div className="atlas-graph-breadcrumb">
              <button type="button" onClick={() => { setGraphView('modules'); setActiveModuleId(null); setSelectedGraphPath(null) }}>All modules</button>
              {graphView === 'files' && activeModule && <><span>›</span><strong>{activeModule.path}</strong></>}
            </div>
            {graphView === 'modules' ? (
              <div className="atlas-visual-graph">
                <div className="atlas-graph-section-heading">
                  <div><span>ARCHITECTURE OVERVIEW</span><h3>Modules and verified dependencies</h3></div>
                  <small>{hierarchy.modules.length} modules · {hierarchy.edges.length} module links</small>
                </div>
                <div className="atlas-blueprint-viewport" aria-label="Interactive module dependency graph">
                  <div className="atlas-blueprint-stage" style={{ height: moduleGraphHeight }}>
                    <svg className="atlas-blueprint-wires" width="1270" height={moduleGraphHeight} viewBox={`0 0 1270 ${moduleGraphHeight}`} role="img" aria-label="Verified directional connections between modules">
                      <defs><marker id="atlas-module-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8" fill="none" stroke="#79a9d7" strokeWidth="1.4"/></marker></defs>
                      {moduleGraphEdges.map((edge) => {
                        const from = moduleGraphNodes.find((node) => node.id === edge.from)
                        const to = moduleGraphNodes.find((node) => node.id === edge.to)
                        if (!from || !to) return null
                        const forward = to.x > from.x
                        const sx = forward ? from.x + 320 : from.x
                        const tx = forward ? to.x : to.x + 320
                        const sy = from.y + 72
                        const ty = to.y + 72
                        const bend = Math.max(70, Math.abs(tx - sx) * .42)
                        return <g key={edge.id}><path className="atlas-blueprint-wire" d={`M ${sx} ${sy} C ${sx + (forward ? bend : -bend)} ${sy}, ${tx - (forward ? bend : -bend)} ${ty}, ${tx} ${ty}`} markerEnd="url(#atlas-module-arrow)"/><text className="atlas-blueprint-wire-label" x={(sx+tx)/2} y={(sy+ty)/2-9}>{edge.count} imports</text></g>
                      })}
                    </svg>
                    {moduleGraphNodes.map((module) => {
                      const outgoing = hierarchy.edges.filter((edge) => edge.from === module.id).length
                      const incoming = hierarchy.edges.filter((edge) => edge.to === module.id).length
                      return <button type="button" key={module.id} className="atlas-blueprint-node atlas-blueprint-module" style={{ left: module.x, top: module.y }} onClick={() => { setActiveModuleId(module.id); setGraphView('files'); setSelectedGraphPath(module.files[0]?.path ?? null) }}>
                        <span className="atlas-blueprint-node-head"><span className="atlas-blueprint-port"/> MODULE <span className="atlas-blueprint-node-action">OPEN ↗</span></span>
                        <strong>{module.name}</strong><small>{module.path}</small>
                        <span className="atlas-blueprint-node-foot"><b>{module.files.length}</b> files <i/> <b>{outgoing}</b> out <i/> <b>{incoming}</b> in</span>
                      </button>
                    })}
                  </div>
                </div>
                {hierarchy.modules.length > visibleModules.length && <p className="repository-empty">Showing {visibleModules.length} of {hierarchy.modules.length} modules. Refine the search to focus the canvas.</p>}
                <section className="atlas-edge-map">
                  <div className="atlas-graph-section-heading"><div><span>CONNECTION EVIDENCE</span><h3>Verified module links</h3></div><small>{moduleGraphEdges.length} visible links</small></div>
                  {moduleGraphEdges.length ? <div className="atlas-edge-list">{moduleGraphEdges.map((edge) => {
                    const from = hierarchy.modules.find((module) => module.id === edge.from)
                    const to = hierarchy.modules.find((module) => module.id === edge.to)
                    return <button type="button" className="atlas-edge-item" key={edge.id} onClick={() => { if (to) { setActiveModuleId(to.id); setGraphView('files'); setSelectedGraphPath(to.files[0]?.path ?? null) } }}>
                      <span className="atlas-edge-endpoint"><i/> <strong>{from?.name ?? edge.from}</strong></span><span className="atlas-edge-arrow"><span/><b>{edge.count} verified imports</b><span/></span><span className="atlas-edge-endpoint destination"><i/> <strong>{to?.name ?? edge.to}</strong></span><span className="atlas-edge-action">Inspect destination ↗</span>
                    </button>
                  })}</div> : <p className="repository-empty">No verified cross-module imports were found. Internal file dependencies may still exist within modules.</p>}
                </section>
              </div>
            ) : activeModule ? (
              <div className="atlas-module-detail atlas-module-detail-redesign">
                <section className="atlas-file-graph-panel">
                  <div className="atlas-graph-section-heading"><div><span>MODULE / FILE NODES</span><h3>{activeModule.name}</h3></div><small>{activeModule.files.length} files</small></div>
                  <div className="atlas-blueprint-viewport atlas-file-blueprint-viewport" aria-label="Interactive file dependency graph">
                    <div className="atlas-blueprint-stage" style={{ height: fileGraphHeight }}>
                      <svg className="atlas-blueprint-wires" width="1270" height={fileGraphHeight} viewBox={`0 0 1270 ${fileGraphHeight}`} role="img" aria-label="Verified directional connections between files">
                        <defs><marker id="atlas-file-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8" fill="none" stroke="#79a9d7" strokeWidth="1.4"/></marker></defs>
                        {fileGraphEdges.map((edge) => {
                          const from = fileGraphNodes.find((node) => node.path === edge.from)
                          const to = fileGraphNodes.find((node) => node.path === edge.to)
                          if (!from || !to) return null
                          const forward = to.x > from.x
                          const sx = forward ? from.x + 320 : from.x
                          const tx = forward ? to.x : to.x + 320
                          const sy = from.y + 72
                          const ty = to.y + 72
                          const bend = Math.max(70, Math.abs(tx - sx) * .42)
                          return <path key={edge.id} className="atlas-blueprint-wire" d={`M ${sx} ${sy} C ${sx + (forward ? bend : -bend)} ${sy}, ${tx - (forward ? bend : -bend)} ${ty}, ${tx} ${ty}`} markerEnd="url(#atlas-file-arrow)"/>
                        })}
                      </svg>
                      {fileGraphNodes.map((file) => {
                        const outgoing = dependencies.edges.filter((edge) => edge.from === file.path).length
                        const incoming = dependencies.edges.filter((edge) => edge.to === file.path).length
                        return <button type="button" key={file.path} className={`atlas-blueprint-node atlas-blueprint-file${selectedGraphPath === file.path ? ' selected' : ''}`} style={{ left: file.x, top: file.y }} onClick={() => setSelectedGraphPath(file.path)}>
                          <span className="atlas-blueprint-node-head"><span className="atlas-blueprint-port file"/> {file.language.toUpperCase()} FILE <span className="atlas-blueprint-node-action">{selectedGraphPath === file.path ? 'SELECTED' : 'INSPECT'}</span></span>
                          <strong>{file.name}</strong><small>{file.path}</small>
                          <span className="atlas-blueprint-node-foot"><b>{outgoing}</b> outgoing <i/> <b>{incoming}</b> incoming</span>
                        </button>
                      })}
                    </div>
                  </div>
                  {activeModule.files.length > visibleFiles.length && <p className="repository-empty">Showing {visibleFiles.length} of {activeModule.files.length} files in this module. Refine the search to focus the canvas.</p>}
                </section>
                <aside className="atlas-cross-module-panel atlas-file-inspector">
                  <span className="atlas-inspector-kicker">DEPENDENCY INSPECTOR</span>
                  <h3>{selectedGraphNode?.name ?? 'Select a file'}</h3>
                  {selectedGraphNode && <p>{selectedGraphNode.path}</p>}
                  {selectedGraphPath && selectedGraphLinks.length ? <div className="atlas-file-edge-list">{selectedGraphLinks.map((edge) => {
                    const outgoing = edge.from === selectedGraphPath
                    const otherPath = outgoing ? edge.to : edge.from
                    const otherModuleId = hierarchy.fileModule[otherPath]
                    const otherModule = hierarchy.modules.find((module) => module.id === otherModuleId)
                    return <button type="button" className="atlas-file-edge" key={edge.id} onClick={() => {
                      if (otherModule && otherModule.id !== activeModule.id) { setActiveModuleId(otherModule.id); setGraphView('files') }
                      setSelectedGraphPath(otherPath)
                    }}>
                      <span>{outgoing ? 'IMPORTS →' : '← IMPORTED BY'}</span><strong>{otherPath.split('/').at(-1)}</strong><small>{otherPath} · line {edge.line}</small>
                      {otherModule && otherModule.id !== activeModule.id && <em>Open {otherModule.name} ↗</em>}
                    </button>
                  })}</div> : <p>{selectedGraphPath ? 'No verified file dependencies for this selection.' : 'Choose a file node to inspect its connections.'}</p>}
                  <div className="atlas-inspector-summary"><b>{selectedGraphLinks.filter((edge) => edge.from === selectedGraphPath).length}</b> outgoing <i/> <b>{selectedGraphLinks.filter((edge) => edge.to === selectedGraphPath).length}</b> incoming</div>
                </aside>
                {hierarchy.edges.some((edge) => edge.from === activeModule.id || edge.to === activeModule.id) && <section className="atlas-module-neighbours"><div className="atlas-graph-section-heading"><div><span>CROSS-MODULE LINKS</span><h3>Connected modules</h3></div></div><div className="atlas-neighbour-list">{hierarchy.edges.filter((edge) => edge.from === activeModule.id || edge.to === activeModule.id).map((edge) => {
                  const outgoing = edge.from === activeModule.id
                  const target = hierarchy.modules.find((module) => module.id === (outgoing ? edge.to : edge.from))
                  return target ? <button type="button" key={edge.id} onClick={() => { setActiveModuleId(target.id); setSelectedGraphPath(target.files[0]?.path ?? null) }}><span>{outgoing ? 'OUTGOING →' : '← INCOMING'}</span><strong>{target.name}</strong><small>{edge.count} verified imports</small></button> : null
                })}</div></section>}
              </div>
            ) : <p className="repository-empty">Choose a module to inspect its files.</p>}
            <div className="atlas-legend"><span><i style={{ background: '#c9f36b' }} />Module</span><span><i style={{ background: '#9bc5f5' }} />Source file</span><span className="atlas-legend-line"><i />Verified cross-module import</span></div>
          </>
        ) : (
          <>
            <div className="atlas-real-graph-status"><strong>DEMO DATA</strong><span>Import a repository to explore its modules and files.</span></div>
            <div className="atlas-module-grid">
              {nodes.filter((node) => node.kind === 'module' || node.kind === 'service' || node.kind === 'test').map((node) => <button type="button" className="atlas-module-card" key={node.id} onClick={() => setSelectedId(node.id)}><span className="atlas-module-kicker">SAMPLE {node.kind.toUpperCase()}</span><strong>{node.title}</strong><small>{node.subtitle}</small><span className="atlas-module-open">Demo module</span></button>)}
            </div>
          </>
        )}
      </div>
      {repository ? (
        <aside className="atlas-inspector">
          <div className="atlas-inspector-top">
            <div><span>INSPECTOR / {graphView === 'modules' ? 'MODULE OVERVIEW' : 'SOURCE FILE'}</span><h3>{graphView === 'modules' ? 'Project modules' : selectedGraphNode?.name ?? 'Select a file'}</h3></div>
            <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>{expanded ? 'Hide details' : 'Show details'}</button>
          </div>
          {expanded && graphView === 'modules' && <p>{hierarchy.modules.length} modules are grouped from repository paths. Open a module to see its files and cross-module links.</p>}
          {expanded && graphView === 'files' && activeModule && <>
            <p>{activeModule.path}</p>
            {selectedGraphPath && <div className="atlas-inspector-meta"><span>FILE</span><strong>{selectedGraphPath}</strong></div>}
            <div className="atlas-related"><span>VERIFIED CONNECTIONS</span>
              {selectedGraphLinks.length ? selectedGraphLinks.map((edge) => <div key={edge.id}><button type="button" onClick={() => { const other = edge.from === selectedGraphPath ? edge.to : edge.from; const targetModule = hierarchy.fileModule[other]; if (targetModule && targetModule !== activeModule.id) { setActiveModuleId(targetModule); setGraphView('files') } setSelectedGraphPath(other) }}>{edge.from === selectedGraphPath ? 'imports → ' + edge.to : 'imported by ← ' + edge.from} · line {edge.line}</button></div>) : <div><span>No verified internal dependencies for this file.</span></div>}
            </div>
            {selectedFileCrossModules.length > 0 && <div className="atlas-related"><span>CONNECTED MODULES</span>{selectedFileCrossModules.map((edge) => { const target = hierarchy.modules.find((module) => module.id === edge.targetModule); return target ? <button type="button" key={edge.id} onClick={() => { setActiveModuleId(target.id); setGraphView('files'); setSelectedGraphPath(edge.otherPath) }}>{target.name} · {edge.otherPath} · line {edge.line} ↗</button> : null })}</div>}
          </>}
        </aside>
      ) : (
        <aside className="atlas-inspector"><div className="atlas-inspector-top"><div><span>INSPECTOR / SAMPLE CANVAS</span><h3>{selected.title}</h3></div></div><p>{selected.description}</p></aside>
      )}
      <p className="atlas-footnote">{repository ? "The canvas starts with repository modules, opens files only inside a selected module, and exposes connected modules when a selected file crosses module boundaries. Verified import evidence remains separate from manifest-declared external packages. GitHub import currently supports public repositories; manifest parsing and source resolution are first-pass heuristics." : "Imported file and symbol indexes are real local analysis results. The canvas shows sample modules until a repository is imported."} Source text stays local and is not uploaded or persisted.</p>
    </section>
  )
}
