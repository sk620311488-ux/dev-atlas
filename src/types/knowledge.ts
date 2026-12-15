import type { Project } from './project'

export interface KnowledgeNote {
  id: string
  title: string
  content: string
  projectId: string
  createdAt: string
  updatedAt: string
}

export type NewKnowledgeNote = Pick<KnowledgeNote, 'title' | 'content' | 'projectId'>

export function getNoteProjectName(note: KnowledgeNote, projects: Project[]): string {
  return projects.find((project) => project.id === note.projectId)?.name ?? 'Unlinked project'
}
