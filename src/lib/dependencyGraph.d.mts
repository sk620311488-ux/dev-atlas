export interface DependencyEdge {
  id: string
  from: string
  to: string
  language: 'dart' | 'python'
  line: number
  statement: string
  specifier: string
  kind: 'import' | 'from-import' | 'export' | 'part'
  evidence: { path: string; line: number }
  status: 'verified'
}
export interface UnresolvedDependency {
  from: string
  specifier: string
  line: number
  statement: string
  kind: string
  reason: 'external-or-unmatched-package' | 'not-found-in-selected-files'
}
export interface DependencyGraph {
  schemaVersion: 1
  edges: DependencyEdge[]
  unresolved: UnresolvedDependency[]
  summary: {
    filesAnalysed: number
    verifiedEdges: number
    unresolvedImports: number
    pythonEdges: number
    dartEdges: number
  }
}
export function buildDependencyGraph(sourceFiles: Iterable<{path:string;language:'dart'|'python';content:string}>, options?: {packageName?:string}): DependencyGraph
