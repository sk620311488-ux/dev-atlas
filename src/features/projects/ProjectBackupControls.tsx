import { useRef, useState } from 'react'
import { createBackup, parseBackup } from '../../lib/projectBackup.mjs'
import { restoreBackupData } from '../../lib/restoreBackup.mjs'
import { loadInitialKnowledgeNotes } from '../../lib/knowledgeStorage'
import { loadInitialMilestones } from '../../lib/milestoneStorage'
import type { Project } from '../../types/project'

interface ProjectBackupControlsProps {
  projects: Project[]
  projectStorageAvailable?: boolean
  onRestore: (projects: Project[]) => void
}

export function ProjectBackupControls({ projects, onRestore, projectStorageAvailable=true }: ProjectBackupControlsProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')

  function exportBackup() {
    try {
      if(!projectStorageAvailable)throw new Error("Backup stopped: projects could not be read safely. Original stored records were not changed.")
      const noteData = loadInitialKnowledgeNotes()
      const milestoneData = loadInitialMilestones()
      if (!noteData.storageAvailable || !milestoneData.storageAvailable) {
        throw new Error('Backup stopped: notes or milestones could not be read safely from this browser.')
      }

      const backup = createBackup(projects, noteData.notes, milestoneData.milestones)
      const file = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = `dev-atlas-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setMessage(`Complete backup exported: ${projects.length} projects, ${noteData.notes.length} notes, and ${milestoneData.milestones.length} milestones.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not export this backup.')
    }
  }

  async function importBackup(file?: File) {
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setMessage('Backup file must be 5 MB or smaller.')
      return
    }

    try {
      const backup = parseBackup(await file.text())
      const summary = backup.schemaVersion === 2
        ? `${backup.projects.length} projects, ${backup.notes?.length ?? 0} notes, and ${backup.milestones?.length ?? 0} milestones`
        : `${backup.projects.length} projects`
      const legacyNote = backup.schemaVersion === 1
        ? '\n\nThis is an older project-only backup. Your current notes and milestones will be kept unchanged.'
        : '\n\nThis replaces the projects, notes, and milestones currently stored in this browser.'
      const confirmed = window.confirm(`Restore ${summary}?${legacyNote}`)
      if (!confirmed) return

      restoreBackupData(backup)
      onRestore(backup.projects)
      setMessage(`Restored ${summary}.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not restore this backup.')
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <div className="backup-controls">
      <button className="secondary-button" onClick={exportBackup} title="Download a complete DevAtlas workspace backup">↓ Export</button>
      <button className="secondary-button" onClick={() => fileInput.current?.click()} title="Restore a DevAtlas workspace backup">↑ Import</button>
      <input
        ref={fileInput}
        className="visually-hidden"
        type="file"
        accept="application/json,.json"
        aria-label="Choose a DevAtlas backup file"
        onChange={(event) => void importBackup(event.target.files?.[0])}
      />
      {message && <span className="backup-message" role="status">{message}</span>}
    </div>
  )
}

