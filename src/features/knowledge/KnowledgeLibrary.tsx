import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Project } from '../../types/project'
import type { KnowledgeNote } from '../../types/knowledge'
import { createKnowledgeNote, loadInitialKnowledgeNotes, saveKnowledgeNotes } from '../../lib/knowledgeStorage'

interface KnowledgeLibraryProps {
  projects: Project[]
}

export function KnowledgeLibrary({ projects }: KnowledgeLibraryProps) {
  const [initialNotes] = useState(loadInitialKnowledgeNotes)
  const [notes, setNotes] = useState<KnowledgeNote[]>(initialNotes.notes)
  const [search, setSearch] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [storageSaved, setStorageSaved] = useState(initialNotes.storageAvailable)

  useEffect(() => {
    if (!initialNotes.storageAvailable) {
      setStorageSaved(false)
      return
    }
    setStorageSaved(saveKnowledgeNotes(notes))
  }, [notes, initialNotes.storageAvailable])

  const filteredNotes = useMemo(() => {
    const query = search.trim().toLowerCase()
    return notes
      .filter((note) => !query || `${note.title} ${note.content}`.toLowerCase().includes(query))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [notes, search])

  function resetForm() {
    setTitle('')
    setContent('')
    setProjectId(projects[0]?.id ?? '')
    setEditingId(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanTitle = title.trim()
    const cleanContent = content.trim()
    if (!cleanTitle || !cleanContent || !projectId) return

    if (editingId) {
      setNotes((current) => current.map((note) => note.id === editingId
        ? { ...note, title: cleanTitle, content: cleanContent, projectId, updatedAt: new Date().toISOString() }
        : note))
      setMessage('Note updated.')
    } else {
      setNotes((current) => [createKnowledgeNote({ title: cleanTitle, content: cleanContent, projectId }), ...current])
      setMessage('Note added to your Knowledge Library.')
    }
    resetForm()
  }

  function startEditing(note: KnowledgeNote) {
    setTitle(note.title)
    setContent(note.content)
    setProjectId(projects.some((project) => project.id === note.projectId) ? note.projectId : '')
    setEditingId(note.id)
    setMessage('')
  }

  function deleteNote(note: KnowledgeNote) {
    if (!window.confirm(`Delete “${note.title}”?`)) return
    setNotes((current) => current.filter((item) => item.id !== note.id))
    if (editingId === note.id) resetForm()
    setMessage('Note deleted.')
  }

  return (
    <section className="knowledge-section">
      <div className="knowledge-heading">
        <div><h2>Knowledge Library</h2><p>Keep useful technical notes connected to your projects.</p></div>
        <span className="knowledge-count">{notes.length} {notes.length === 1 ? 'NOTE' : 'NOTES'}</span>
      </div>

      {message && <div className="notice" role="status"><span>{message}</span><button onClick={() => setMessage('')} aria-label="Dismiss message">×</button></div>}
      {!storageSaved && <div className="knowledge-warning" role="alert">Notes could not be saved in this browser. Export or copy important content before leaving this page.</div>}

      <div className="knowledge-layout">
          {projects.length === 0 ? (
            <div className="empty-state"><div className="empty-icon">▤</div><h3>Create a project to add notes</h3><p>Your saved notes remain available below, even when no projects currently exist.</p></div>
          ) : (
          <form className="knowledge-editor" onSubmit={handleSubmit}>
            <div className="knowledge-editor-title">{editingId ? 'Edit note' : 'New note'}</div>
            <label className="field-label">Note title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. How Supabase RLS works" maxLength={100} required /></label>
            <label className="field-label">Related project<select value={projectId} onChange={(event) => setProjectId(event.target.value)} required><option value="">Choose a project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
            <label className="field-label">Your notes<textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="Write an explanation, commands, links, or things you want to remember..." rows={8} maxLength={12000} required /></label>
            <div className="knowledge-editor-footer"><small>{content.length}/12,000 characters</small><div><button type="button" className="secondary-button" onClick={resetForm}>Clear</button><button type="submit" className="primary-button">{editingId ? 'Save changes' : 'Add note'}</button></div></div>
          </form>
          )}

          <div className="knowledge-list-panel">
            <div className="knowledge-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search note titles and content..." aria-label="Search notes" /></div>
            {filteredNotes.length === 0 ? (
              <div className="empty-state knowledge-empty"><div className="empty-icon">▤</div><h3>{search ? 'No matching notes' : 'Your library is empty'}</h3><p>{search ? 'Try a different word.' : 'Create your first project note using the form.'}</p></div>
            ) : (
              <div className="knowledge-note-list">
                {filteredNotes.map((note) => {
                  const relatedProject = projects.find((project) => project.id === note.projectId)
                  return (
                    <article className="knowledge-note" key={note.id}>
                      <div className="knowledge-note-top"><span>{relatedProject?.name ?? 'Unlinked project'}</span><div><button className="icon-button" onClick={() => startEditing(note)} aria-label={`Edit ${note.title}`}>✎</button><button className="icon-button" onClick={() => deleteNote(note)} aria-label={`Delete ${note.title}`}>×</button></div></div>
                      <h3>{note.title}</h3><p>{note.content}</p>
                      <small>UPDATED {new Date(note.updatedAt).toLocaleDateString()}</small>
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        </div>
    </section>
  )
}
