import type { ParsedBackup } from './projectBackup.mjs'

export function restoreBackupData(backup: ParsedBackup, storage?: Storage): { restoredCollections: number }
