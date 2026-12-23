import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { NewProject, Project, ProjectStatus } from '../../types/project'

interface ProjectFormModalProps {
  initialProject?: Project
  onClose: () => void
  onSave: (project: NewProject) => void
}

export function ProjectFormModal({ initialProject, onClose, onSave }: ProjectFormModalProps) {
  const [name, setName] = useState(initialProject?.name ?? '')
  const [description, setDescription] = useState(initialProject?.description ?? '')
  const [status, setStatus] = useState<ProjectStatus>(initialProject?.status ?? 'Planning')
  const [technologies, setTechnologies] = useState(initialProject?.technologies.join(', ') ?? '')
  const [error, setError] = useState('')
  const dialog = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(()=>{
    const prior=document.activeElement as HTMLElement|null
    dialog.current?.querySelector<HTMLInputElement>('input')?.focus()
    const keydown=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();closeRef.current();return}
      if(event.key!=='Tab')return
      const items=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])')??[])
      if(!items.length)return
      const first=items[0],last=items[items.length-1]
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
      if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
    }
    document.addEventListener('keydown',keydown)
    return()=>{document.removeEventListener('keydown',keydown);prior?.focus()}
  },[])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) {
      setError('A project name is required.')
      return
    }

    onSave({
      name: name.trim(),
      description: description.trim(),
      status,
      technologies: technologies.split(',').map((item) => item.trim()).filter(Boolean),
    })
  }

  const editing = Boolean(initialProject)

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={dialog} className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading">
          <div>
            <div className="eyebrow">{editing ? 'UPDATE WORKSPACE ITEM' : 'NEW WORKSPACE ITEM'}</div>
            <h2 id="modal-title">{editing ? 'Edit project' : 'Create a project'}</h2>
            <p>{editing ? 'Update the details of this project.' : 'Give your project a home in DevAtlas.'}</p>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close dialog">×</button>
        </div>
        <form onSubmit={submit}>
          <label className="field-label">Project name <span>*</span>
            <input value={name} onChange={(event) => { setName(event.target.value); setError('') }} placeholder="e.g. My next big idea" maxLength={60} />
          </label>
          <label className="field-label">Description
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What are you building?" rows={3} maxLength={240} />
          </label>
          <div className="form-row">
            <label className="field-label">Status
              <select value={status} onChange={(event) => setStatus(event.target.value as ProjectStatus)}>
                <option>Planning</option><option>In progress</option><option>Paused</option>
              </select>
            </label>
            <label className="field-label">Technologies
              <input value={technologies} onChange={(event) => setTechnologies(event.target.value)} placeholder="React, TypeScript" />
              <small>Separate with commas</small>
            </label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button">{editing ? 'Save changes' : 'Create project'} <span>→</span></button>
          </div>
        </form>
      </section>
    </div>
  )
}

