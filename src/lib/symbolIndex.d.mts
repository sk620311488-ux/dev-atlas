export type SymbolLanguage = 'dart' | 'python' | 'javascript' | 'typescript' | 'java' | 'go' | 'rust'
export type SymbolKind = 'class' | 'enum' | 'mixin' | 'typedef' | 'extension' | 'accessor' | 'function' | 'method' | 'type' | 'struct' | 'trait' | 'record'
export interface RepositorySymbol {
  id: string
  name: string
  kind: SymbolKind
  language: SymbolLanguage
  path: string
  line: number
  signature: string
}
export interface SymbolIndex {
  schemaVersion: 1
  indexedAt: string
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
export function extractSymbolsFromSource(source: string, file: { path: string; language: SymbolLanguage }, limit?: number): RepositorySymbol[]
export function buildSymbolIndex(files: Iterable<{ path: string; language: SymbolLanguage; content: string }>, indexedAt?: string, maxSymbols?: number): SymbolIndex
export function saveSymbolIndex(index: SymbolIndex, storage?: Pick<Storage, 'setItem'> | null): boolean
export function loadSymbolIndex(storage?: Pick<Storage, 'getItem'> | null): SymbolIndex | null
export function clearSymbolIndex(storage?: Pick<Storage, 'removeItem'> | null): boolean
export const REPOSITORY_SYMBOLS_KEY: string
export const MAX_SYMBOL_SOURCE_FILE_BYTES: number
export const MAX_SYMBOL_SOURCE_TOTAL_BYTES: number
export const MAX_INDEXED_SYMBOLS: number
