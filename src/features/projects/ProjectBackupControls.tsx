import { useRef, useState } from 'react'
import { createBackup, parseBackup } from '../../lib/projectBackup.mjs'
import type { Project } from '../../types/project'

interface ProjectBackupControlsProps {
  projects: Project[]
  onRestore: (projects: Project[]) => void
}

export function ProjectBackupControls({ projects, onRestore }: ProjectBackupControlsProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')

  function exportBackup() {
    try {
      const backup = createBackup(projects)
      const file = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = `dev-atlas-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setMessage('Backup exported.')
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
      const restoredProjects = parseBackup(await file.text())
      const confirmed = window.confirm(
        `Restore ${restoredProjects.length} project(s)? This replaces the projects currently in this browser.`,
      )
      if (!confirmed) return
      onRestore(restoredProjects)
      setMessage(`Restored ${restoredProjects.length} project(s).`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not restore this backup.')
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <div className="backup-controls">
      <button className="secondary-button" onClick={exportBackup} title="Download a JSON backup">↓ Export</button>
      <button className="secondary-button" onClick={() => fileInput.current?.click()} title="Restore from a DevAtlas JSON backup">↑ Import</button>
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
