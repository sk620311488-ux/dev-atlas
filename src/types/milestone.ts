export interface Milestone {
  id: string
  projectId: string
  title: string
  description: string
  targetDate: string
  createdAt: string
  updatedAt: string
}

export type NewMilestone = Pick<Milestone, 'projectId' | 'title' | 'description' | 'targetDate'>
