export interface DependencyImportRecord { specifier: string; line: number; statement: string; kind: string; importedNames?: string[]; relative?: boolean }
export interface DependencyImportFile { path: string; language: 'dart' | 'python'; size: number; lastModified: number; imports: DependencyImportRecord[] }
export interface DependencyImportCache { schemaVersion: 1; packageName?: string; files: DependencyImportFile[] }
export interface DependencyEdge { id: string; from: string; to: string; language: import('./symbolIndex.mjs').SymbolLanguage; line: number; statement: string; specifier: string; kind: string; evidence: { path: string; line: number }; status: 'verified' }
export interface UnresolvedDependency { from: string; specifier: string; line: number; statement: string; kind: string; reason: 'external-or-unmatched-package' | 'not-found-in-selected-files' }
export interface DependencyGraph { schemaVersion: 1; edges: DependencyEdge[]; unresolved: UnresolvedDependency[]; summary: { filesAnalysed: number; verifiedEdges: number; unresolvedImports: number; pythonEdges: number; dartEdges: number } }
export function extractDependencyImports(file: {path:string;language:'dart'|'python';content:string}): {path:string;language:'dart'|'python';imports:DependencyImportRecord[]} | null
export function mergeDependencyImportCache(previous:DependencyImportCache|null, plan: import('./incrementalScan.mjs').IncrementalScanPlan, scannedFiles: Iterable<DependencyImportFile>, options?:{packageName?:string}): DependencyImportCache
export function buildDependencyGraphFromCache(cache:DependencyImportCache|null, options?:{packageName?:string}):DependencyGraph
export function buildDependencyGraph(sourceFiles:Iterable<{path:string;language:'dart'|'python';content:string}>, options?:{packageName?:string}):DependencyGraph
export function saveDependencyImportCache(cache:DependencyImportCache, storage?:Pick<Storage,'setItem'>|null):boolean
export function loadDependencyImportCache(storage?:Pick<Storage,'getItem'>|null):DependencyImportCache|null
export function clearDependencyImportCache(storage?:Pick<Storage,'removeItem'>|null):boolean
export const DEPENDENCY_CACHE_KEY:string
