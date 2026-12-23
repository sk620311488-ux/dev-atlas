import { useState } from 'react'
import type { Project } from '../../types/project'
import { loadInitialKnowledgeNotes } from '../../lib/knowledgeStorage'
import { loadInitialMilestones } from '../../lib/milestoneStorage'
import { inspectWorkspaceStorage } from '../../lib/workspaceHealth.mjs'

interface WorkspaceHealthProps {
  projects: Project[]
  projectStorageAvailable: boolean
}

const labels = {
  empty: 'Empty — no saved records yet',
  healthy: 'Healthy — all records loaded',
  partial: 'Needs attention — some records were rejected',
  corrupt: 'Needs attention — saved data is unreadable',
  unavailable: 'Unavailable — browser blocked storage access',
}

export function WorkspaceHealth({ projects, projectStorageAvailable }: WorkspaceHealthProps) {
  const [refreshKey, setRefreshKey] = useState(0)
  const notes = loadInitialKnowledgeNotes()
  const milestones = loadInitialMilestones()
  const safeStorage = { getItem: (key: string) => window.localStorage.getItem(key) }
  const reports = inspectWorkspaceStorage(safeStorage, {
    projects: projects.length,
    notes: notes.notes.length,
    milestones: milestones.milestones.length,
  })
  const blocked = !projectStorageAvailable || !notes.storageAvailable || !milestones.storageAvailable
  const hasProblem = blocked || reports.some((item) => ['partial', 'corrupt', 'unavailable'].includes(item.status))

  return (
    <section className="health-section" aria-labelledby="health-title">
      <div className="health-heading">
        <div><h2 id="health-title">Workspace storage health</h2><p>Read-only checks of the data saved in this browser.</p></div>
        <button className="secondary-button" onClick={() => setRefreshKey((value) => value + 1)}>↻ Refresh</button>
      </div>
      <div className={hasProblem ? 'health-summary attention' : 'health-summary'}>
        <strong>{hasProblem ? 'Some data needs attention' : 'No storage problems detected'}</strong>
        <p>{hasProblem
          ? 'Do not clear browser data. Try exporting a backup first. If the backup is blocked by corrupt records, keep the original browser data and restore only from a known-good backup.'
          : 'Your saved collections can be read. Keep a backup somewhere outside this browser.'}</p>
      </div>
      <div className="health-list" key={refreshKey}>
        {reports.map((report) => (
          <article className="health-item" key={report.key}>
            <div><strong>{report.key.replace('dev-atlas.', '').replace('.v1', '')}</strong><small>{labels[report.status]}</small></div>
            <span>{report.validCount === null ? '—' : report.validCount} / {report.recordCount === null ? '—' : report.recordCount} records</span>
          </article>
        ))}
      </div>
      <div className="health-guidance">
        <h3>Safe recovery steps</h3>
        <ol>
          <li>Use <strong>Export</strong> in Workspace backup to save a copy of any data that is still readable.</li>
          <li>If you have a recent DevAtlas JSON backup, use <strong>Import</strong> to restore it after reviewing the replacement confirmation.</li>
          <li>If a collection is marked partial or corrupt, avoid editing that collection until a backup has been secured.</li>
        </ol>
        <p>These checks do not repair or modify stored data. “Healthy” means the records passed the current loader checks; it is not a guarantee against future browser or device failure.</p>
      </div>
    </section>
  )
}

