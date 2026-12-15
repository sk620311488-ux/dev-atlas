import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Project } from '../../types/project'
import type { Milestone } from '../../types/milestone'
import { createMilestone, loadInitialMilestones, saveMilestones } from '../../lib/milestoneStorage'

interface TimelineProps {
  projects: Project[]
}

export function Timeline({ projects }: TimelineProps) {
  const [initialData] = useState(loadInitialMilestones)
  const [milestones, setMilestones] = useState<Milestone[]>(initialData.milestones)
  const [storageSaved, setStorageSaved] = useState(initialData.storageAvailable)
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [targetDate, setTargetDate] = useState(new Date().toISOString().slice(0, 10))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!initialData.storageAvailable) {
      setStorageSaved(false)
      return
    }
    setStorageSaved(saveMilestones(milestones))
  }, [milestones, initialData.storageAvailable])

  const visibleMilestones = useMemo(() => {
    const query = search.trim().toLowerCase()
    return [...milestones]
      .filter((item) => !query || `${item.title} ${item.description} ${projects.find((project) => project.id === item.projectId)?.name ?? 'unlinked'}`.toLowerCase().includes(query))
      .sort((a, b) => a.targetDate.localeCompare(b.targetDate) || a.createdAt.localeCompare(b.createdAt))
  }, [milestones, projects, search])

  function resetForm() {
    setProjectId(projects[0]?.id ?? '')
    setTitle('')
    setDescription('')
    setTargetDate(new Date().toISOString().slice(0, 10))
    setEditingId(null)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanTitle = title.trim()
    if (!projectId || !cleanTitle || !targetDate) return

    if (editingId) {
      setMilestones((current) => current.map((item) => item.id === editingId
        ? { ...item, projectId, title: cleanTitle, description: description.trim(), targetDate, updatedAt: new Date().toISOString() }
        : item))
      setMessage('Milestone updated.')
    } else {
      setMilestones((current) => [...current, createMilestone({ projectId, title: cleanTitle, description: description.trim(), targetDate })])
      setMessage('Milestone added to your timeline.')
    }
    resetForm()
  }

  function edit(item: Milestone) {
    setProjectId(projects.some((project) => project.id === item.projectId) ? item.projectId : '')
    setTitle(item.title)
    setDescription(item.description)
    setTargetDate(item.targetDate)
    setEditingId(item.id)
    setMessage('')
  }

  function remove(item: Milestone) {
    if (!window.confirm(`Delete milestone “${item.title}”?`)) return
    setMilestones((current) => current.filter((entry) => entry.id !== item.id))
    if (editingId === item.id) resetForm()
    setMessage('Milestone deleted.')
  }

  const today = new Date().toISOString().slice(0, 10)

  return (
    <section className="timeline-section">
      <div className="timeline-heading">
        <div><h2>Project Timeline</h2><p>Plan and review important milestones across your projects.</p></div>
        <span className="timeline-count">{milestones.length} {milestones.length === 1 ? 'MILESTONE' : 'MILESTONES'}</span>
      </div>

      {message && <div className="notice" role="status"><span>{message}</span><button onClick={() => setMessage('')} aria-label="Dismiss message">×</button></div>}
      {!storageSaved && <div className="knowledge-warning" role="alert">Timeline changes could not be saved in this browser. Copy important details before leaving this page.</div>}

      <div className="timeline-layout">
        {projects.length === 0 ? (
          <div className="empty-state"><div className="empty-icon">◷</div><h3>Create a project first</h3><p>Your existing milestones remain visible, but new milestones need a project.</p></div>
        ) : (
          <form className="timeline-editor" onSubmit={submit}>
            <h3>{editingId ? 'Edit milestone' : 'New milestone'}</h3>
            <label className="field-label">Project<select value={projectId} onChange={(event) => setProjectId(event.target.value)} required><option value="">Choose a project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
            <label className="field-label">Milestone title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. First public beta" maxLength={100} required /></label>
            <label className="field-label">Target date<input type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} required /></label>
            <label className="field-label">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What should be completed?" rows={4} maxLength={1000} /></label>
            <div className="timeline-form-actions"><button type="button" className="secondary-button" onClick={resetForm}>Clear</button><button type="submit" className="primary-button">{editingId ? 'Save changes' : 'Add milestone'}</button></div>
          </form>
        )}

        <div className="timeline-list-panel">
          <label className="technology-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search milestones or projects..." aria-label="Search milestones" /></label>
          {visibleMilestones.length === 0 ? (
            <div className="empty-state timeline-empty"><div className="empty-icon">◷</div><h3>{search ? 'No matching milestones' : 'Your timeline is empty'}</h3><p>{search ? 'Try another search term.' : 'Add a milestone to give your project journey a clear direction.'}</p></div>
          ) : (
            <div className="timeline-list">
              {visibleMilestones.map((item) => {
                const project = projects.find((entry) => entry.id === item.projectId)
                const dateLabel = new Date(`${item.targetDate}T00:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
                return (
                  <article className="timeline-item" key={item.id}>
                    <div className="timeline-date"><strong>{dateLabel}</strong><span className={item.targetDate < today ? 'timeline-status past' : item.targetDate === today ? 'timeline-status today' : 'timeline-status upcoming'}>{item.targetDate < today ? 'PAST' : item.targetDate === today ? 'TODAY' : 'UPCOMING'}</span></div>
                    <div className="timeline-card">
                      <div className="timeline-card-top"><span>{project?.name ?? 'Unlinked project'}</span><div><button className="icon-button" onClick={() => edit(item)} aria-label={`Edit ${item.title}`}>✎</button><button className="icon-button" onClick={() => remove(item)} aria-label={`Delete ${item.title}`}>×</button></div></div>
                      <h3>{item.title}</h3>
                      {item.description && <p>{item.description}</p>}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>
      <p className="technology-hint">Milestones are stored locally in this browser. Deleting a project does not delete its milestones; they remain marked as unlinked.</p>
    </section>
  )
}
