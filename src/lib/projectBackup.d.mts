import type { Project } from '../types/project'

export interface ProjectBackup {
  app: 'DevAtlas'
  schemaVersion: 1
  exportedAt: string
  projects: Project[]
}

export function createBackup(projects: Project[], exportedAt?: string): ProjectBackup
export function parseBackup(contents: string): Project[]
