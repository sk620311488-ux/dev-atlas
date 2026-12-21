export type IndexedLanguage = 'dart' | 'python' | 'javascript' | 'typescript' | 'java' | 'go' | 'rust' | 'config'
export type IndexedFileKind = 'source' | 'manifest'
export interface IndexedRepositoryFile {
  path: string
  name: string
  extension: string
  language: IndexedLanguage
  kind: IndexedFileKind
  size: number
}
export interface RepositoryIndex {
  schemaVersion: 1
  repositoryName: string
  indexedAt: string
  projectType: 'flutter' | 'dart' | 'python' | 'javascript' | 'typescript' | 'java' | 'go' | 'rust' | 'mixed' | 'unknown'
  files: IndexedRepositoryFile[]
  summary: {
    totalFiles: number
    dartFiles: number
    pythonFiles: number
    otherSourceFiles: number
    manifestFiles: number
    ignoredCount: number
    truncated: boolean
  }
}
export function buildRepositoryIndex(files: Iterable<{ name?: string; relativePath?: string; webkitRelativePath?: string; size?: number }>, indexedAt?: string): RepositoryIndex
export function saveRepositoryIndex(index: RepositoryIndex, storage?: Pick<Storage, 'setItem'> | null): boolean
export function loadRepositoryIndex(storage?: Pick<Storage, 'getItem'> | null): RepositoryIndex | null
export function clearRepositoryIndex(storage?: Pick<Storage, 'removeItem'> | null): boolean
export const REPOSITORY_INDEX_KEY: string
export const MAX_INDEXED_FILES: number
