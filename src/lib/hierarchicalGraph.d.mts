import type { IndexedRepositoryFile } from './repositoryIndex.mjs'
export interface HierarchicalModule { id: string; name: string; path: string; files: IndexedRepositoryFile[] }
export interface HierarchicalModuleEdge { id: string; from: string; to: string; count: number; evidence: Array<{ from: string; to: string; line: number }> }
export function buildHierarchicalGraph(files: Iterable<IndexedRepositoryFile>, edges: Iterable<{ from: string; to: string; line: number }>): { modules: HierarchicalModule[]; edges: HierarchicalModuleEdge[]; fileModule: Record<string, string> }
