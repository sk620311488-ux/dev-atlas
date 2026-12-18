export interface GitHubImportResult { files: File[]; repository: string; branch: string; defaultBranch: string; skipped: number; candidateCount: number; truncated: boolean }
export function parseGitHubRepositoryUrl(value: string): { owner: string; repository: string; fullName: string; branch: string } | null
export function importPublicGitHubRepository(input: string, options?: { branch?: string; fetcher?: typeof fetch }): Promise<GitHubImportResult>
export const GITHUB_IMPORT_MAX_FILES: number
export const GITHUB_IMPORT_MAX_SOURCE_BYTES: number
