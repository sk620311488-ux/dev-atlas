import type { Project } from '../types/project'
import type { KnowledgeNote } from '../types/knowledge'
import type { Milestone } from '../types/milestone'

export interface ProjectBackup {
  app: 'DevAtlas'
  schemaVersion: 2
  exportedAt: string
  projects: Project[]
  notes: KnowledgeNote[]
  milestones: Milestone[]
}

export interface ParsedBackup {
  schemaVersion: 1 | 2
  projects: Project[]
  notes: KnowledgeNote[] | null
  milestones: Milestone[] | null
}

export function createBackup(projects: Project[], notes?: KnowledgeNote[], milestones?: Milestone[], exportedAt?: string): ProjectBackup
export function parseBackup(contents: string): ParsedBackup
