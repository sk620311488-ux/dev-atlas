import {useGraphGate} from '../account/GraphAccountGate'
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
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
import {saveRelationshipSnapshot,loadRelationshipSnapshot,clearRelationshipSnapshot} from '../../lib/repositoryRelationshipSnapshot.mjs'
import { importPublicGitHubRepository } from '../../lib/githubRepository.mjs'
import { extractAdditionalSymbols, buildAdditionalDependencyGraph } from '../../lib/languages/adapters.mjs'
import type { AdapterSourceFile } from '../../lib/languages/adapters.mjs'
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


export function CodeAtlas() {
  const gate = useGraphGate()
  const [selectedId, setSelectedId] = useState('app')
  const [query, setQuery] = useState('')
  const [scale, setScale] = useState(1)
  const [expanded, setExpanded] = useState(true)
  const [repository, setRepository] = useState<RepositoryIndex | null>(() => loadRepositoryIndex())
  const [restoredGraph] = useState(()=>loadRelationshipSnapshot(repository))
  const [symbols, setSymbols] = useState<SymbolIndex | null>(() => {const stored=loadSymbolIndex();return restoredGraph&&stored?.indexedAt===repository?.indexedAt?stored:null})
  const [selectedSymbolId, setSelectedSymbolId] = useState<string | null>(null)
  const [isIndexingSymbols, setIsIndexingSymbols] = useState(false)
  const [importMessage, setImportMessage] = useState(repository&&!restoredGraph?'Saved repository metadata is available. Rescan to rebuild the complete verified graph.':'')
  const [githubUrl, setGithubUrl] = useState('')
  const [githubBranch, setGithubBranch] = useState('')
  const [isImportingGitHub, setIsImportingGitHub] = useState(false)
  const [externalDependencies, setExternalDependencies] = useState<ExternalDependency[]>(() => restoredGraph?loadExternalDependencies():[])
  const [forceFullRescan, setForceFullRescan] = useState(false)
  const [dependencies, setDependencies] = useState<DependencyGraph>(() => restoredGraph??buildDependencyGraphFromCache(null))
  const [selectedDependencyId, setSelectedDependencyId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  const busy=isImportingGitHub||isIndexingSymbols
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
  const [graphMode, setGraphMode] = useState<'progressive' | 'full'>('progressive')
  const [fullGraphFilter, setFullGraphFilter] = useState<'all' | 'selected'>('all')
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null)
  const [activeDirectoryPath, setActiveDirectoryPath] = useState<string | null>(null)
  const [connectedModuleId, setConnectedModuleId] = useState<string | null>(null)
  const hierarchy = useMemo(() => buildHierarchicalGraph(repository?.files ?? [], dependencies.edges), [repository, dependencies])

  const fullGraphLayout = useMemo(() => {
    const nodeWidth = 232, nodeHeight = 76, moduleGap = 310, rowGap = 104, top = 72
    const positions = new Map<string, { x: number; y: number; moduleId: string }>()
    const items: Array<{ path: string; name: string; language: string; moduleId: string; x: number; y: number }> = []
    hierarchy.modules.forEach((module, moduleIndex) => {
      module.files.forEach((file, fileIndex) => {
        const x = 28 + moduleIndex * moduleGap, y = top + fileIndex * rowGap
        positions.set(file.path, { x, y, moduleId: module.id })
        items.push({ path: file.path, name: file.name, language: file.language, moduleId: module.id, x, y })
      })
    })
    const edges = dependencies.edges.flatMap((edge) => {
      const from = positions.get(edge.from), to = positions.get(edge.to)
      if (!from || !to) return []
      const forward = to.x > from.x
      const startX = from.x + (forward ? nodeWidth : 0), endX = to.x + (forward ? 0 : nodeWidth)
      const startY = from.y + nodeHeight / 2, endY = to.y + nodeHeight / 2
      const bend = Math.max(56, Math.abs(endX - startX) * 0.42), direction = forward ? 1 : -1
      const path = from.moduleId === to.moduleId
        ? 'M ' + (from.x + nodeWidth) + ' ' + startY + ' C ' + (from.x + nodeWidth + 82) + ' ' + startY + ', ' + (to.x + nodeWidth + 82) + ' ' + endY + ', ' + (to.x + nodeWidth) + ' ' + endY
        : 'M ' + startX + ' ' + startY + ' C ' + (startX + direction * bend) + ' ' + startY + ', ' + (endX - direction * bend) + ' ' + endY + ', ' + endX + ' ' + endY
      return [{ ...edge, path }]
    })
    const maxRows = Math.max(1, ...hierarchy.modules.map((module) => module.files.length))
    return { items, edges, width: Math.max(760, 48 + hierarchy.modules.length * moduleGap), height: top + maxRows * rowGap + 50, nodeWidth, nodeHeight }
  }, [hierarchy, dependencies])
  const activeModule = hierarchy.modules.find((module) => module.id === activeModuleId) ?? null
  const selectedFileModule = selectedGraphPath ? hierarchy.fileModule[selectedGraphPath] : undefined
  const selectedGraphNode = repository?.files.find((file) => file.path === selectedGraphPath) ?? null
  const selectedGraphLinks = selectedGraphPath ? dependencies.edges.filter((edge) => edge.from === selectedGraphPath || edge.to === selectedGraphPath) : []
  const directoryFiles = (activeModule?.files ?? []).filter((file) => !activeDirectoryPath || file.path.slice(0, file.path.lastIndexOf('/')) === activeDirectoryPath)
  const directoryChildren = (activeModule?.files ?? []).reduce<string[]>((items, file) => {
    const relative = activeDirectoryPath ? file.path.slice(activeDirectoryPath.length + 1) : file.path.slice(activeModule?.path.length ?? 0).replace(/^\//, '')
    const child = relative.split('/')[0]
    if (relative.includes('/') && child && !items.includes(child)) items.push(child)
    return items
  }, []).sort()
  const visibleModules = hierarchy.modules.filter((module) => !query.trim() || module.path.toLowerCase().includes(query.toLowerCase()) || module.files.some((file) => file.path.toLowerCase().includes(query.toLowerCase())))
  const connectedFiles = selectedGraphPath ? selectedGraphLinks.map((edge) => {
    const outgoing = edge.from === selectedGraphPath
    const path = outgoing ? edge.to : edge.from
    return { edge, path, outgoing, moduleId: hierarchy.fileModule[path] }
  }) : []
  const connectedPathSet = connectedModuleId && activeModuleId === connectedModuleId ? new Set(connectedFiles.filter((item) => item.moduleId === connectedModuleId).map((item) => item.path)) : null
  const visibleDirectoryFiles = directoryFiles.filter((file) => (!connectedPathSet || connectedPathSet.has(file.path)) && (!query.trim() || file.path.toLowerCase().includes(query.toLowerCase())))
  const connectedModules = Array.from(new Map(connectedFiles.filter((item) => item.moduleId && item.moduleId !== selectedFileModule).map((item) => [item.moduleId!, item])).values())
  const shownConnectedFiles = connectedModuleId ? connectedFiles.filter((item) => item.moduleId === connectedModuleId) : connectedFiles
  const affectedFiles = (() => {
    if (!selectedGraphPath) return { direct: [] as string[], transitive: [] as string[] }
    const reverse = new Map<string, Set<string>>()
    for (const edge of dependencies.edges) {
      if (!reverse.has(edge.to)) reverse.set(edge.to, new Set())
      reverse.get(edge.to)!.add(edge.from)
    }
    const direct = Array.from(reverse.get(selectedGraphPath) ?? [])
    const visited = new Set<string>([selectedGraphPath])
    const queue = [...direct]
    const transitive: string[] = []
    while (queue.length) {
      const path = queue.shift()!
      if (visited.has(path)) continue
      visited.add(path)
      if (!direct.includes(path)) transitive.push(path)
      for (const parent of reverse.get(path) ?? []) if (!visited.has(parent)) queue.push(parent)
    }
    return { direct, transitive }
  })()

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

  function handleRepositorySelection(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (selectedFiles.length) gate('Code Atlas', () => void analyzeSelection(selectedFiles))
  }

  async function analyzeSelection(selectedFiles: File[], repositoryLabel?: string) {
    const index = buildRepositoryIndex(selectedFiles)
    if (repositoryLabel) index.repositoryName = repositoryLabel
    const forceRescan = forceFullRescan || Boolean(repositoryLabel) || !repository || !loadRelationshipSnapshot(repository) || repository.repositoryName !== index.repositoryName
    setForceFullRescan(false)

    if (index.files.length === 0) {
      setImportMessage('No supported source files or dependency manifests were found. Supported languages: Dart, Python, JavaScript, TypeScript, Java, Go, and Rust.')
      return
    }

    setIsIndexingSymbols(true)
    setImportMessage('Comparing local file metadata and preparing an incremental scan…')

    try {
      const selectedByPath = new Map(selectedFiles.map((file) => [
        ((file as File & { relativePath?: string }).relativePath || file.webkitRelativePath || file.name).replace(/\\/g, '/').replace(/^\.\//, ''),
        file,
      ]))
      const sourceDescriptors = index.files
        .filter((file) => file.kind === 'source' && ['dart', 'python'].includes(file.language))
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
      const previousCache = forceRescan?null:loadIncrementalScanCache()
      const previousDependencyCache = forceRescan?null:loadDependencyImportCache()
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
          const sourceFile = { path: descriptor.path, language: descriptor.language as 'dart' | 'python', content }
          const result = buildSymbolIndex([sourceFile])
          const dependencyImports = extractDependencyImports(sourceFile)
          scannedFiles.push({ ...descriptor, language: descriptor.language as 'dart' | 'python', symbols: result.symbols, imports: dependencyImports?.imports ?? [] })
        } catch {
          skippedSourceFiles += 1
          // Keep the file metadata, but do not retain stale symbols for an unreadable changed file.
        }
      }

      const baseSymbolResult = mergeIncrementalSymbolCache(previousCache, plan, scannedFiles)
      const dependencyCache = mergeDependencyImportCache(previousDependencyCache, dependencyPlan, scannedFiles as DependencyImportFile[])
      const manifest = selectedFiles.find((file) => ((file as File & { relativePath?: string }).relativePath || file.webkitRelativePath || file.name).split('/').at(-1)?.toLowerCase() === 'pubspec.yaml')
      let packageName = ''
      if (manifest && manifest.size <= MAX_SYMBOL_SOURCE_FILE_BYTES) {
        try { packageName = (await manifest.text()).match(/^name:\s*([A-Za-z0-9_]+)/m)?.[1] ?? '' } catch { /* optional manifest metadata */ }
      }
      dependencyCache.packageName = packageName
      const dependencyResult = buildDependencyGraphFromCache(dependencyCache, { packageName })
      const manifestContents = await Promise.all(selectedFiles
        .filter((file) => ['pubspec.yaml', 'requirements.txt', 'pyproject.toml', 'pipfile', 'setup.py', 'setup.cfg', 'package.json', 'go.mod', 'cargo.toml', 'pom.xml', 'build.gradle', 'build.gradle.kts'].includes(((file as File & { relativePath?: string }).relativePath || file.webkitRelativePath || file.name).split('/').at(-1)?.toLowerCase() ?? ''))
        .map(async (file) => ({ name: ((file as File & { relativePath?: string }).relativePath || file.webkitRelativePath || file.name).split('/').at(-1), path: (file as File & { relativePath?: string }).relativePath || file.webkitRelativePath || file.name, content: file.size <= MAX_SYMBOL_SOURCE_FILE_BYTES ? await file.text() : '' })))
      const additionalSourceFiles: AdapterSourceFile[] = []
      for (const descriptor of index.files.filter((file) => file.kind === 'source' && !['dart', 'python'].includes(file.language))) {
        const file = selectedByPath.get(descriptor.path)
        if (!file || file.size > MAX_SYMBOL_SOURCE_FILE_BYTES || totalBytes + file.size > MAX_SYMBOL_SOURCE_TOTAL_BYTES) { skippedSourceFiles += 1; continue }
        try {
          const content = await file.text()
          const bytes = new TextEncoder().encode(content).byteLength
          if (bytes > MAX_SYMBOL_SOURCE_FILE_BYTES || totalBytes + bytes > MAX_SYMBOL_SOURCE_TOTAL_BYTES) { skippedSourceFiles += 1; continue }
          totalBytes += bytes
          additionalSourceFiles.push({ path: descriptor.path, language: descriptor.language as AdapterSourceFile['language'], content })
        } catch { skippedSourceFiles += 1 }
      }
      const additionalSymbols: ReturnType<typeof extractAdditionalSymbols> = []
      for (const file of additionalSourceFiles) {
        const remaining: number = 10000 - baseSymbolResult.symbols.length - additionalSymbols.length
        if (remaining <= 0) break
        additionalSymbols.push(...extractAdditionalSymbols(file, remaining))
      }
      const symbolResult = {
        ...baseSymbolResult,
        indexedAt:index.indexedAt,
        symbols: baseSymbolResult.symbols.concat(additionalSymbols).slice(0, 10000),
        summary: {
          ...baseSymbolResult.summary,
          totalSymbols: Math.min(10000, baseSymbolResult.symbols.length + additionalSymbols.length),
          classes: baseSymbolResult.symbols.concat(additionalSymbols).filter((item) => item.kind === 'class').length,
          functions: baseSymbolResult.symbols.concat(additionalSymbols).filter((item) => item.kind === 'function').length,
          methods: baseSymbolResult.symbols.concat(additionalSymbols).filter((item) => item.kind === 'method').length,
          other: baseSymbolResult.symbols.concat(additionalSymbols).filter((item) => !['class', 'function', 'method'].includes(item.kind)).length,
          scannedFiles: baseSymbolResult.summary.scannedFiles + additionalSourceFiles.length,
          scannedBytes: totalBytes,
          skippedFiles: skippedSourceFiles,
          truncated: baseSymbolResult.summary.truncated || baseSymbolResult.symbols.length + additionalSymbols.length >= 10000,
        },
      }
      const goModules = manifestContents.filter((item) => item.name?.toLowerCase() === 'go.mod').flatMap((item) => {
        const module = item.content.match(/^module\s+([^\s]+)/m)?.[1]
        if (!module) return []
        const directory = item.path.includes('/') ? item.path.slice(0, item.path.lastIndexOf('/')) : ''
        return [{ module, directory }]
      })
      const additionalGraph = buildAdditionalDependencyGraph(additionalSourceFiles, goModules)
      const combinedDependencyResult = {
        ...dependencyResult,
        edges: dependencyResult.edges.concat(additionalGraph.edges),
        unresolved: dependencyResult.unresolved.concat(additionalGraph.unresolved),
        summary: {
          ...dependencyResult.summary,
          filesAnalysed: dependencyResult.summary.filesAnalysed + additionalSourceFiles.length,
          verifiedEdges: dependencyResult.edges.length + additionalGraph.edges.length,
          unresolvedImports: dependencyResult.unresolved.length + additionalGraph.unresolved.length,
        },
      }
      const externalResult = parseExternalDependencies(manifestContents)
      if(!mounted.current)return
      // Commit only a completed scan. Invalidate the old generation before
      // independent storage writes; a partial failure cannot link stale data.
      const cleared=clearRelationshipSnapshot()
      const indexSaved=saveRepositoryIndex(index)
      const externalSaved=saveExternalDependencies(externalResult.dependencies)
      setRepository(index)
      setExternalDependencies(externalResult.dependencies)
      setGraphView('modules')
      setActiveModuleId(null)
      setSelectedGraphPath(null)
      symbolResult.summary.skippedFiles = skippedSourceFiles
      setSymbols(symbolResult)
      setSelectedSymbolId(symbolResult.symbols[0]?.id ?? null)
      const cacheSaved = saveIncrementalScanCache(baseSymbolResult)
      const dependencyCacheSaved = saveDependencyImportCache(dependencyCache)
      const symbolsSaved = saveSymbolIndex(symbolResult)
      const graphSaved=cleared&&indexSaved&&externalSaved&&cacheSaved&&dependencyCacheSaved&&symbolsSaved&&saveRelationshipSnapshot(index,combinedDependencyResult)
      setDependencies(combinedDependencyResult)
      setSelectedDependencyId(combinedDependencyResult.edges[0]?.id ?? null)
      const scanLabel = forceRescan ? 'Full rescan' : 'Incremental scan'
      setImportMessage(
        `${scanLabel}: ${plan.newFiles.length} new, ${plan.changedFiles.length} changed, ${plan.unchangedFiles.length} unchanged, and ${plan.deletedFiles.length} deleted source files; dependency cache ${dependencyPlan.newFiles.length} new, ${dependencyPlan.changedFiles.length} changed, ${dependencyPlan.unchangedFiles.length} unchanged, ${dependencyPlan.deletedFiles.length} deleted. Analysed ${symbolResult.summary.scannedFiles} files (${(symbolResult.summary.scannedBytes / 1024).toFixed(1)} KB); ${symbolResult.summary.totalSymbols} symbols and ${combinedDependencyResult.summary.verifiedEdges} verified dependency edges are now indexed. ${skippedSourceFiles ? `${skippedSourceFiles} files were skipped by the safety/read limits. ` : ''}${!graphSaved ? 'Browser storage could not save a complete analysis. Rescan after reload.' : ''} Source contents remain local and are not stored.`,
      )
    } catch(error) {
      if(mounted.current)setImportMessage('Scan failed. Previous analysis was retained. '+(error instanceof Error?error.message:'Try selecting readable source files.'))
    } finally {
      if(mounted.current)setIsIndexingSymbols(false)
    }
  }

  async function importFromGitHub() {
    setIsImportingGitHub(true)
    setImportMessage('Connecting to GitHub and reading the selected public repository…')
    try {
      const imported = await importPublicGitHubRepository(githubUrl, { branch: githubBranch })
      if(!mounted.current)return
      setGithubUrl('https://github.com/' + imported.repository)
      setGithubBranch(imported.branch)
      await analyzeSelection(imported.files, imported.repository)
      setImportMessage((current) => current + ` GitHub: ${imported.repository} · branch ${imported.branch}. Downloaded ${imported.files.length}/${imported.candidateCount} supported files.${imported.skipped ? ` ${imported.skipped} files could not be fetched or exceeded safety limits.` : ''}${imported.truncated ? ' The GitHub tree exceeded the file index cap.' : ''}`)
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : 'GitHub import failed. Please try again.')
    } finally {
      setIsImportingGitHub(false)
    }
  }

  function removeRepositoryIndex() {
    const removedGraph=clearRelationshipSnapshot()
    const removedIndex = clearRepositoryIndex()
    const removedSymbols = clearSymbolIndex()
    const removedScanCache = clearIncrementalScanCache()
    const removedDependencyCache = clearDependencyImportCache()
    const removedExternalDependencies = clearExternalDependencies()
    setExternalDependencies([])
    setDependencies(buildDependencyGraphFromCache(null))
    setSelectedDependencyId(null)
    setRepository(null)
    setSymbols(null)
    setSelectedSymbolId(null)
    setImportMessage(
      removedGraph && removedIndex && removedSymbols && removedScanCache && removedDependencyCache && removedExternalDependencies
        ? 'The saved repository and symbol indexes were removed. Your original files were not changed.'
        : 'The indexes were cleared from this view, but browser storage did not confirm every deletion.',
    )
  }

  return (
    <section className="code-atlas">
      <div className="code-atlas-heading">
        <div>
          <div className="code-atlas-kicker">SOURCE ANALYSIS</div>
          <h2>Explore how software fits together.</h2>
          <p>Import a Dart, Python, JavaScript, TypeScript, Java, Go, or Rust project to build a local file, symbol, and evidence-backed dependency index.</p>
        </div>
        <span className="demo-indicator"><i /> {repository ? 'INDEXED REPOSITORY' : 'CANVAS DEMO'}</span>
      </div>

      <section className="repository-import" aria-labelledby="repository-import-title">
        <details className="github-import-panel github-import-details">
          <summary>Import public GitHub repository</summary>
          <div><p>Import a public repository directly by URL. Source files are fetched into this browser for local analysis; no GitHub token is requested.</p></div>
          <div className="github-import-fields">
            <input value={githubUrl} onChange={(event) => setGithubUrl(event.target.value)} placeholder="https://github.com/owner/repository" aria-label="GitHub repository URL" />
            <input value={githubBranch} onChange={(event) => setGithubBranch(event.target.value)} placeholder="Branch (optional; default branch if blank)" aria-label="GitHub branch" />
            <button type="button" onClick={()=>gate('Code Atlas',()=>void importFromGitHub())} disabled={busy || !githubUrl.trim()}>{isImportingGitHub ? 'Importing…' : 'Import GitHub repo'}</button>
          </div>
          <p className="github-import-note">Public repositories need no token · GitHub API rate limits apply · for private repositories, open More tools → Connections → GitHub.</p>
        </details>
        <div className="repository-import-heading">
          <div>
            <h3 id="repository-import-title">Repository import</h3>
            <p>Choose a project folder on desktop, or select multiple supported source files. Supports Dart, Python, JavaScript, TypeScript, Java, Go, and Rust. Source contents are analysed locally and are not uploaded or saved.</p>
          </div>
          <div className="repository-import-actions">
            <button type="button" disabled={busy} onClick={() => gate('Code Atlas', () => { setForceFullRescan(false); openFilePicker('folder') })}>Choose folder</button>
            <button type="button" disabled={busy} onClick={() => gate('Code Atlas', () => { setForceFullRescan(false); openFilePicker('files') })}>Choose files</button>
            {repository&&<button type="button" disabled={busy} onClick={() => gate('Code Atlas', () => { setForceFullRescan(true); openFilePicker('folder') })}>Full rescan</button>}
          </div>
        </div>
        <input ref={fileInputRef} className="repository-file-input" type="file" multiple onChange={handleRepositorySelection} aria-label="Choose repository files" />
        {importMessage && <p className="repository-import-message" role="status">{importMessage}</p>}
        {repository && (
          <div className="repository-index">
            <div className="repository-index-heading">
              <div><strong>{repository.repositoryName}</strong><span>{repository.projectType.toUpperCase()} PROJECT · INDEXED {new Date(repository.indexedAt).toLocaleString()}</span></div>
              <button type="button" className="repository-clear-button" disabled={busy} onClick={removeRepositoryIndex}>Remove index</button>
            </div>
            <div className="repository-index-stats">
              <span><strong>{repository.summary.totalFiles}</strong> indexed files</span>
              <span><strong>{repository.summary.dartFiles}</strong> Dart</span>
              <span><strong>{repository.summary.pythonFiles}</strong> Python</span>
              <span><strong>{repository.summary.otherSourceFiles}</strong> JS/TS/Java/Go/Rust</span>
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
            <button type="button" onClick={() => { setScale(1); setQuery(''); setGraphView('modules'); setActiveModuleId(null); setActiveDirectoryPath(null); setSelectedGraphPath(null); setConnectedModuleId(null); setSelectedId('app') }}>Reset</button>
          </div>
        </div>
        {repository ? (
          <>
            <div className="atlas-real-graph-status">
              <strong>LIVE HIERARCHICAL GRAPH</strong>
              <span>{hierarchy.modules.length} modules · {repository.summary.totalFiles - repository.summary.manifestFiles} source files · {dependencies.edges.length} verified file connections</span>
              {graphView === 'files' && activeModule ? <span>MODULE / {activeModule.path}</span> : <span>PROJECT / MODULE OVERVIEW</span>}
            </div>

            <div className="atlas-mode-switch" role="group" aria-label="Graph display mode">
              <button type="button" className={graphMode === 'progressive' ? 'active' : ''} onClick={() => setGraphMode('progressive')}>Progressive Explorer</button>
              <button type="button" className={graphMode === 'full' ? 'active' : ''} onClick={() => { setGraphMode('full'); setGraphView('modules'); setActiveModuleId(null); setActiveDirectoryPath(null); setConnectedModuleId(null) }}>Full Repository Graph</button>
            </div>
            <div className="atlas-graph-breadcrumb">
              <button type="button" onClick={() => { setGraphView('modules'); setActiveModuleId(null); setSelectedGraphPath(null) }}>All modules</button>
              {graphView === 'files' && activeModule && <><span>›</span><strong>{activeDirectoryPath ?? activeModule.path}</strong>{connectedModuleId && <><span>›</span><strong>Files connected to original selection</strong></>}</>}
            </div>

            {graphMode === 'full' ? (
              <section className="atlas-full-graph-panel">
                <div className="atlas-graph-section-heading"><div><span>FULL REPOSITORY / FILE-LEVEL MAP</span><h3>All indexed files and verified connections</h3></div><small>{fullGraphLayout.items.length} files · {fullGraphLayout.edges.length} connections</small></div>
                <div className="atlas-full-graph-controls"><span>Every node represents an indexed source file. Wires represent verified imports.</span><div><button type="button" className={fullGraphFilter === 'all' ? 'active' : ''} onClick={() => setFullGraphFilter('all')}>All connections</button><button type="button" className={fullGraphFilter === 'selected' ? 'active' : ''} onClick={() => setFullGraphFilter('selected')} disabled={!selectedGraphPath}>Selected file focus</button></div></div>
                <div className="atlas-full-graph-scroll"><div className="atlas-full-graph-scaled" style={{ width: fullGraphLayout.width * scale, height: fullGraphLayout.height * scale }}><div className="atlas-full-graph-canvas" style={{ width: fullGraphLayout.width, height: fullGraphLayout.height, transform: "scale(" + scale + ")", transformOrigin: "top left" }}>
                  <svg className="atlas-full-graph-wires" width={fullGraphLayout.width} height={fullGraphLayout.height} aria-label="Verified repository dependency connections">
                    <defs><marker id="atlas-full-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6" fill="none" stroke="#78a9c9" strokeWidth="1.2" /></marker></defs>
                    {fullGraphLayout.edges.filter((edge) => fullGraphFilter === 'all' || edge.from === selectedGraphPath || edge.to === selectedGraphPath).map((edge) => <path key={edge.id} d={edge.path} className={selectedGraphPath && (edge.from === selectedGraphPath || edge.to === selectedGraphPath) ? 'focused' : ''} markerEnd="url(#atlas-full-arrow)"><title>{edge.from} imports {edge.to} · line {edge.line}</title></path>)}
                  </svg>
                  {hierarchy.modules.map((module, index) => <div className="atlas-full-graph-lane" key={module.id} style={{ left: 28 + index * 310, height: fullGraphLayout.height - 28 }}><strong>{module.name}</strong><small>{module.path} · {module.files.length} files</small></div>)}
                  {fullGraphLayout.items.map((item) => <button type="button" key={item.path} className={'atlas-full-graph-node' + (selectedGraphPath === item.path ? ' selected' : '')} style={{ left: item.x, top: item.y, width: fullGraphLayout.nodeWidth, height: fullGraphLayout.nodeHeight }} onClick={() => setSelectedGraphPath(item.path)} title={item.path}><span>{item.language.toUpperCase()} FILE</span><strong>{item.name}</strong><small>{item.path}</small><b>{dependencies.edges.filter((edge) => edge.from === item.path).length} out · {dependencies.edges.filter((edge) => edge.to === item.path).length} in</b></button>)}
                </div></div></div>
                <p className="atlas-full-graph-note">The full map can be wider and taller than the viewport. Scroll horizontally and vertically. Select a file to highlight its verified incoming and outgoing connections; use Selected file focus to reduce visual noise.</p>
              </section>
            ) : (
            graphView === 'modules' ? (
              <div className="atlas-visual-graph atlas-progressive">
                <div className="atlas-graph-section-heading"><div><span>LEVEL 1 / PROJECT MODULES</span><h3>Choose a module to explore</h3></div><small>{visibleModules.length} modules</small></div>
                <div className="atlas-progressive-grid">{visibleModules.map((module) => <button type="button" className="atlas-progressive-node" key={module.id} onClick={() => { setActiveModuleId(module.id); setActiveDirectoryPath(module.path); setGraphView('files'); setSelectedGraphPath(null); setConnectedModuleId(null) }}><span>MODULE</span><strong>{module.name}</strong><small>{module.path}</small><b>{module.files.length} source files · Open ↗</b></button>)}</div>
              </div>
            ) : activeModule ? (
              <div className="atlas-progressive-detail">
                <div className="atlas-progressive-main">
                  <div className="atlas-graph-section-heading"><div><span>LEVEL 2 / MODULE CONTENTS</span><h3>{activeDirectoryPath?.split('/').at(-1) ?? activeModule.name}</h3></div><small>{directoryChildren.length} nested folders · {visibleDirectoryFiles.length} files</small></div>
                  {activeDirectoryPath !== activeModule.path && <button type="button" className="atlas-progressive-back" onClick={() => { const parent = activeDirectoryPath?.slice(0,activeDirectoryPath.lastIndexOf('/')); setActiveDirectoryPath(parent && parent.length >= activeModule.path.length ? parent : activeModule.path); setSelectedGraphPath(null) }}>← Parent folder</button>}
                  {directoryChildren.length > 0 && <div className="atlas-progressive-grid">{directoryChildren.map((name) => { const path = (activeDirectoryPath ?? activeModule.path) + '/' + name; return <button type="button" className="atlas-progressive-node folder" key={path} onClick={() => { setActiveDirectoryPath(path); setSelectedGraphPath(null) }}><span>NESTED MODULE / FOLDER</span><strong>📁 {name}</strong><small>{path}</small><b>Explore folder ↗</b></button> })}</div>}
                  <div className="atlas-progressive-grid files">{visibleDirectoryFiles.map((file) => <button type="button" className={`atlas-progressive-node file${selectedGraphPath === file.path ? ' selected' : ''}`} key={file.path} onClick={() => { setSelectedGraphPath(file.path); setConnectedModuleId(null) }}><span>{file.language.toUpperCase()} FILE</span><strong>📄 {file.name}</strong><small>{file.path}</small><b>{dependencies.edges.filter((edge) => edge.from === file.path).length} outgoing · {dependencies.edges.filter((edge) => edge.to === file.path).length} incoming · Inspect ↗</b></button>)}</div>
                  {visibleDirectoryFiles.length === 0 && directoryChildren.length === 0 && <p className="repository-empty">No source files in this folder.</p>}
                </div>
                <aside className="atlas-progressive-inspector">
                  <span className="atlas-inspector-kicker">LEVEL 3 / FILE DEPENDENCIES</span>
                  <h3>{selectedGraphNode?.name ?? 'Select a file'}</h3>
                  {selectedGraphNode && <p>{selectedGraphNode.path}</p>}
                  {selectedGraphPath && <>
                    <section className="atlas-impact-group"><h4>INCOMING · USED BY THIS FILE</h4>{selectedGraphLinks.filter((edge) => edge.to === selectedGraphPath).map((edge) => <button type="button" key={edge.id} onClick={() => { const moduleId=hierarchy.fileModule[edge.from]; if(moduleId && moduleId!==activeModule.id){setActiveModuleId(moduleId);setActiveDirectoryPath(hierarchy.modules.find((module) => module.id === moduleId)?.path ?? moduleId);setGraphView('files')} setSelectedGraphPath(edge.from) }}>{edge.from.split('/').at(-1)}<small>{edge.from} · line {edge.line}</small></button>)}{selectedGraphLinks.every((edge) => edge.to !== selectedGraphPath) && <p>No verified incoming imports.</p>}</section>
                    <section className="atlas-impact-group"><h4>OUTGOING · IMPORTED BY THIS FILE</h4>{selectedGraphLinks.filter((edge) => edge.from === selectedGraphPath).map((edge) => <button type="button" key={edge.id} onClick={() => { const moduleId=hierarchy.fileModule[edge.to]; if(moduleId && moduleId!==activeModule.id){setActiveModuleId(moduleId);setActiveDirectoryPath(hierarchy.modules.find((module) => module.id === moduleId)?.path ?? moduleId);setGraphView('files')} setSelectedGraphPath(edge.to) }}>{edge.to.split('/').at(-1)}<small>{edge.to} · line {edge.line}</small></button>)}{selectedGraphLinks.every((edge) => edge.from !== selectedGraphPath) && <p>No verified outgoing imports.</p>}</section>
                    {connectedModules.length > 0 && <section className="atlas-impact-group"><h4>CONNECTED MODULES</h4>{connectedModules.map((item) => {const mod=hierarchy.modules.find((m)=>m.id===item.moduleId);return mod ? <button type="button" key={mod.id} onClick={()=>{setConnectedModuleId(mod.id);setActiveModuleId(mod.id);setActiveDirectoryPath(mod.path)}}>{mod.name}<small>{connectedFiles.filter((f)=>f.moduleId===mod.id).length} connected files · Open module ↗</small></button>:null})}</section>}
                    {connectedModuleId && <section className="atlas-impact-group"><h4>FILES CONNECTED TO ORIGINAL SELECTION</h4>{shownConnectedFiles.map((item)=><button type="button" key={item.edge.id} onClick={()=>setSelectedGraphPath(item.path)}>{item.path.split('/').at(-1)}<small>{item.outgoing?'Imported by selected file':'Imports selected file'} · {item.path}</small></button>)}</section>}
                    <section className="atlas-impact-group impact"><h4>POTENTIALLY AFFECTED IF THIS FILE CHANGES</h4><p>Based on reverse traversal of verified imports. This is a potential impact list, not a guarantee of breakage.</p><strong>{affectedFiles.direct.length} direct · {affectedFiles.transitive.length} transitive</strong>{affectedFiles.direct.map((path)=><button type="button" key={path} onClick={()=>setSelectedGraphPath(path)}>DIRECT · {path.split('/').at(-1)}<small>{path}</small></button>)}{affectedFiles.transitive.map((path)=><button type="button" key={path} onClick={()=>setSelectedGraphPath(path)}>TRANSITIVE · {path.split('/').at(-1)}<small>{path}</small></button>)}{affectedFiles.direct.length+affectedFiles.transitive.length===0 && <p>No verified files currently depend on this file.</p>}</section>
                  </>}
                </aside>
              </div>
            ) : <p className="repository-empty">Choose a module to inspect its contents.</p>
            )}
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
            <div><span>INSPECTOR / {graphMode === 'full' ? 'FULL REPOSITORY FILE' : graphView === 'modules' ? 'MODULE OVERVIEW' : 'SOURCE FILE'}</span><h3>{graphMode === 'full' ? selectedGraphNode?.name ?? 'Select a file' : graphView === 'modules' ? 'Project modules' : selectedGraphNode?.name ?? 'Select a file'}</h3></div>
            <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>{expanded ? 'Hide details' : 'Show details'}</button>
          </div>
          {expanded && graphMode === 'full' && <>{selectedGraphNode ? <><p>{selectedGraphNode.path}</p><div className="atlas-related"><span>VERIFIED CONNECTIONS</span>{selectedGraphLinks.length ? selectedGraphLinks.map((edge) => <div key={edge.id}><button type="button" onClick={() => setSelectedGraphPath(edge.from === selectedGraphPath ? edge.to : edge.from)}>{edge.from === selectedGraphPath ? 'OUTGOING → ' + edge.to : 'INCOMING ← ' + edge.from} · line {edge.line}</button></div>) : <div><span>No verified internal dependencies for this file.</span></div>}</div></> : <p>Select any file node in the full repository graph to inspect its verified connections.</p>}</>}
          {expanded && graphView === 'modules' && <p>{hierarchy.modules.length} modules are grouped from repository paths. Open a module to see its files and cross-module links.</p>}
          {expanded && graphView === 'files' && activeModule && <>
            <p>{activeModule.path}</p>
            {selectedGraphPath && <div className="atlas-inspector-meta"><span>FILE</span><strong>{selectedGraphPath}</strong></div>}
            <div className="atlas-related"><span>VERIFIED CONNECTIONS</span>
              {selectedGraphLinks.length ? selectedGraphLinks.map((edge) => <div key={edge.id}><button type="button" onClick={() => { const other = edge.from === selectedGraphPath ? edge.to : edge.from; const targetModule = hierarchy.fileModule[other]; if (targetModule && targetModule !== activeModule.id) { setActiveModuleId(targetModule); setGraphView('files') } setSelectedGraphPath(other) }}>{edge.from === selectedGraphPath ? 'imports → ' + edge.to : 'imported by ← ' + edge.from} · line {edge.line}</button></div>) : <div><span>No verified internal dependencies for this file.</span></div>}
            </div>

          </>}
        </aside>
      ) : (
        <aside className="atlas-inspector"><div className="atlas-inspector-top"><div><span>INSPECTOR / SAMPLE CANVAS</span><h3>{selected.title}</h3></div></div><p>{selected.description}</p></aside>
      )}
      <p className="atlas-footnote">{repository ? "The canvas starts with repository modules, opens files only inside a selected module, and exposes connected modules when a selected file crosses module boundaries. Browser analysis supports Dart, Python, JavaScript, TypeScript, Java, Go, and Rust through shared modular language adapters. Verified import evidence remains separate from manifest-declared external packages. GitHub import supports public repositories; manifest parsing and source resolution are first-pass heuristics." : "Imported file and symbol indexes are real local analysis results. The canvas shows sample modules until a repository is imported."} Source text stays local and is not uploaded or persisted.</p>
    </section>
  )
}

