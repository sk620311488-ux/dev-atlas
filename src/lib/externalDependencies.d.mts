export interface ExternalDependency { id: string; name: string; version: string; ecosystem: 'dart' | 'python'; source: string; status: 'declared' }
export function parseExternalDependencies(manifests: Iterable<{ name?: string; path?: string; content?: string }>): { dependencies: ExternalDependency[]; summary: { total: number; dart: number; python: number } }
