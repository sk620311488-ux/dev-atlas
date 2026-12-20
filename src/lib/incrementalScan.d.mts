import type { RepositorySymbol, SymbolLanguage } from './symbolIndex.mjs'

export interface IncrementalFileDescriptor {
  path: string
  language: SymbolLanguage
  size: number
  lastModified: number
}
export interface CachedSymbolFile extends IncrementalFileDescriptor {
  symbols: RepositorySymbol[]
}
export interface PreviousScanCache { files: IncrementalFileDescriptor[] }
export interface IncrementalScanPlan {
  newFiles: IncrementalFileDescriptor[]
  changedFiles: IncrementalFileDescriptor[]
  unchangedFiles: IncrementalFileDescriptor[]
  deletedFiles: CachedSymbolFile[]
}
export interface IncrementalSymbolCache {
  schemaVersion: 1
  indexedAt: string
  files: CachedSymbolFile[]
  symbols: RepositorySymbol[]
  summary: {
    totalSymbols: number
    classes: number
    functions: number
    methods: number
    other: number
    scannedFiles: number
    skippedFiles: number
    scannedBytes: number
    truncated: boolean
  }
}
export function buildIncrementalScanPlan(previousCache: PreviousScanCache | null, currentFiles: Iterable<IncrementalFileDescriptor>, forceFull?: boolean): IncrementalScanPlan
export function mergeIncrementalSymbolCache(previousCache: IncrementalSymbolCache | null, plan: IncrementalScanPlan, scannedFiles: Iterable<CachedSymbolFile>, indexedAt?: string): IncrementalSymbolCache
export function saveIncrementalScanCache(cache: IncrementalSymbolCache, storage?: Pick<Storage, 'setItem'> | null): boolean
export function loadIncrementalScanCache(storage?: Pick<Storage, 'getItem'> | null): IncrementalSymbolCache | null
export function clearIncrementalScanCache(storage?: Pick<Storage, 'removeItem'> | null): boolean
export const INCREMENTAL_SCAN_KEY: string
