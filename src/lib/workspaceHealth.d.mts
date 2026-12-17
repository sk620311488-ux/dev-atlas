export interface StorageInspection {
  key: string
  status: 'empty' | 'healthy' | 'partial' | 'corrupt' | 'unavailable'
  recordCount: number | null
  validCount: number | null
  bytes: number | null
}
export function inspectStorageCollection(storage: Pick<Storage, 'getItem'>, key: string, loadedCount: number): StorageInspection
export function inspectWorkspaceStorage(storage: Pick<Storage, 'getItem'>, counts: { projects: number; notes: number; milestones: number }): StorageInspection[]
