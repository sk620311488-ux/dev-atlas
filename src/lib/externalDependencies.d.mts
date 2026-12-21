export interface ExternalDependency { id: string; name: string; version: string; ecosystem: 'dart' | 'python' | 'javascript' | 'go' | 'rust' | 'java'; source: string; status: 'declared' }
export function parseExternalDependencies(manifests: Iterable<{ name?: string; path?: string; content?: string }>): { dependencies: ExternalDependency[]; summary: { total: number; dart: number; python: number; javascript: number; go: number; rust: number; java: number } }
export const EXTERNAL_DEPENDENCIES_KEY: string
export function saveExternalDependencies(dependencies: ExternalDependency[], storage?: Pick<Storage, 'setItem'> | null): boolean
export function loadExternalDependencies(storage?: Pick<Storage, 'getItem'> | null): ExternalDependency[]
export function clearExternalDependencies(storage?: Pick<Storage, 'removeItem'> | null): boolean
