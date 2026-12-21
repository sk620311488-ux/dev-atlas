export type AdapterLanguage = 'javascript' | 'typescript' | 'java' | 'go' | 'rust'
export interface AdapterSourceFile { path: string; language: AdapterLanguage; content: string }
export interface AdapterSymbol { id: string; name: string; kind: import('../symbolIndex.mjs').SymbolKind; language: AdapterLanguage; path: string; line: number; signature: string }
export interface AdapterImport { specifier: string; line: number; statement: string; kind: string }
export interface AdapterDependencyEdge { id: string; from: string; to: string; language: AdapterLanguage; line: number; statement: string; specifier: string; kind: string; evidence: { path: string; line: number }; status: 'verified' }
export interface AdapterUnresolvedImport { from: string; specifier: string; line: number; statement: string; kind: string; reason: string }
export function languageForPath(filePath: string): AdapterLanguage | 'dart' | 'python' | null
export function extractAdditionalSymbols(file: AdapterSourceFile, limit?: number): AdapterSymbol[]
export function extractAdditionalImports(file: AdapterSourceFile): AdapterImport[]
export function buildAdditionalDependencyGraph(files: AdapterSourceFile[], goModuleInput?: string | Array<{ module: string; directory?: string }>): { edges: AdapterDependencyEdge[]; unresolved: AdapterUnresolvedImport[] }
