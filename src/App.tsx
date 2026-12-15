import { useEffect, useMemo, useState } from 'react'
import { createProject, loadProjects, saveProjects } from './lib/projectStorage'
import type { NewProject, Project, ProjectStatus } from './types/project'

const starterProjects: Project[] = [
  {
    id: 'demo-sudarshan',
    name: 'Sudarshan Mobile',
    description: 'An education app focused on helping students prepare with structured practice.',
    status: 'In progress',
    technologies: ['Flutter', 'Dart', 'Supabase'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'demo-devatlas',
    name: 'DevAtlas',
    description: 'A local-first visual workspace for projects and technical knowledge.',
    status: 'Planning',
    technologies: ['React', 'TypeScript', 'Vite'],
    updatedAt: new Date().toISOString(),
  },
]

function App() {
  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = loadProjects()
    return saved.length > 0 ? saved : starterProjects
  })
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [activeNav, setActiveNav] = useState('Overview')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    saveProjects(projects)
  }, [projects])

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return projects
    return projects.filter((project) =>
      [project.name, project.description, ...project.technologies]
        .join(' ')
        .toLowerCase()
        .includes(query),
    )
  }, [projects, search])

  function handleCreate(input: NewProject) {
    const project = createProject(input)
    setProjects((current) => [project, ...current])
    setShowCreate(false)
    setNotice(`“${project.name}” was added to your workspace.`)
  }

  function handleDelete(project: Project) {
    const confirmed = window.confirm(`Delete “${project.name}” from this browser workspace?`)
    if (!confirmed) return
    setProjects((current) => current.filter((item) => item.id !== project.id))
    setNotice(`“${project.name}” was deleted.`)
  }

  const inProgressCount = projects.filter((project) => project.status === 'In progress').length

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#overview" onClick={() => setActiveNav('Overview')}>
          <span className="brand-mark">D</span>
          <span className="brand-copy"><strong>devatlas</strong><small>DEVELOPER WORKSPACE</small></span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Main navigation">
          <button className={activeNav === 'Overview' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveNav('Overview')}>
            <span className="nav-icon">⌂</span> Overview
          </button>
          <button className={activeNav === 'Projects' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveNav('Projects')}>
            <span className="nav-icon">▦</span> Projects <span className="nav-count">{projects.length}</span>
          </button>
          <button className="nav-item muted" onClick={() => setNotice('Atlas Graph is planned for a later milestone.')}>
            <span className="nav-icon">◇</span> Atlas Graph <span className="soon">SOON</span>
          </button>
          <button className="nav-item muted" onClick={() => setNotice('Knowledge Library is planned for a later milestone.')}>
            <span className="nav-icon">▤</span> Knowledge Library <span className="soon">SOON</span>
          </button>
          <button className="nav-item muted" onClick={() => setNotice('Timeline is planned for a later milestone.')}>
            <span className="nav-icon">◷</span> Timeline <span className="soon">SOON</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="local-card">
            <span className="local-dot" />
            <div><strong>Local workspace</strong><small>Your projects stay in this browser</small></div>
          </div>
          <div className="sidebar-version">DEVATLAS <span>v0.1.0</span></div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <strong>{activeNav}</strong></div>
          <div className="topbar-right"><span className="status-pill"><i /> All changes saved locally</span><div className="avatar">SK</div></div>
        </header>

        <div className="content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow">TUESDAY, YOUR WORKSPACE</div>
              <h1>{activeNav === 'Projects' ? 'Your projects' : 'Good to see you.'}</h1>
              <p className="subtitle">{activeNav === 'Projects' ? 'Keep every build, idea, and technical detail organised.' : 'Your development world, in one place.'}</p>
            </div>
            <button className="primary-button" onClick={() => setShowCreate(true)}><span>＋</span> New project</button>
          </section>

          <section className="stats-grid" aria-label="Workspace summary">
            <article className="stat-card"><div className="stat-top"><span>Total projects</span><span className="stat-symbol">▦</span></div><strong>{projects.length.toString().padStart(2, '0')}</strong><small>Across your workspace</small></article>
            <article className="stat-card"><div className="stat-top"><span>In progress</span><span className="stat-symbol green">↗</span></div><strong>{inProgressCount.toString().padStart(2, '0')}</strong><small>Projects being built</small></article>
            <article className="stat-card"><div className="stat-top"><span>Technologies</span><span className="stat-symbol purple">⌘</span></div><strong>{new Set(projects.flatMap((project) => project.technologies)).size.toString().padStart(2, '0')}</strong><small>Unique tools and frameworks</small></article>
          </section>

          <section className="projects-section">
            <div className="section-heading">
              <div><h2>Recent projects</h2><p>Your latest work, all together.</p></div>
              <label className="search-box"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search projects..." aria-label="Search projects" /></label>
            </div>

            {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}

            {filteredProjects.length === 0 ? (
              <div className="empty-state"><div className="empty-icon">⌕</div><h3>No projects found</h3><p>Try another search or create a new project.</p><button className="secondary-button" onClick={() => { setSearch(''); setShowCreate(true) }}>Create a project</button></div>
            ) : (
              <div className="project-grid">
                {filteredProjects.map((project) => <ProjectCard key={project.id} project={project} onDelete={() => handleDelete(project)} />)}
                <button className="add-project-card" onClick={() => setShowCreate(true)}><span className="add-circle">＋</span><strong>Create a project</strong><small>Start mapping your next idea</small></button>
              </div>
            )}
          </section>

          <footer className="page-footer"><span>DEVATLAS — BUILT FOR THE WAY YOU BUILD.</span><span>LOCAL-FIRST <b>·</b> NO AI DEPENDENCY</span></footer>
        </div>
      </main>

      {showCreate && <CreateProjectModal onClose={() => setShowCreate(false)} onCreate={handleCreate} />}
    </div>
  )
}

function ProjectCard({ project, onDelete }: { project: Project; onDelete: () => void }) {
  const initials = project.name.split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase() ?? '').join('')
  return (
    <article className="project-card">
      <div className="project-card-top"><div className="project-monogram">{initials || 'P'}</div><button className="icon-button" onClick={onDelete} aria-label={`Delete ${project.name}`} title="Delete project">···</button></div>
      <div className="project-title-row"><h3>{project.name}</h3><span className={`project-status ${project.status.toLowerCase().replace(' ', '-')}`}><i />{project.status}</span></div>
      <p className="project-description">{project.description || 'No description added yet.'}</p>
      <div className="tech-list">{project.technologies.slice(0, 4).map((technology) => <span key={technology}>{technology}</span>)}{project.technologies.length > 4 && <span>+{project.technologies.length - 4}</span>}</div>
      <div className="project-card-footer"><span>UPDATED {new Date(project.updatedAt).toLocaleDateString()}</span><span className="open-arrow">↗</span></div>
    </article>
  )
}

function CreateProjectModal({ onClose, onCreate }: { onClose: () => void; onCreate: (project: NewProject) => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<ProjectStatus>('Planning')
  const [technologies, setTechnologies] = useState('')
  const [error, setError] = useState('')

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) {
      setError('A project name is required.')
      return
    }
    onCreate({ name: name.trim(), description: description.trim(), status, technologies: technologies.split(',').map((item) => item.trim()).filter(Boolean) })
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading"><div><div className="eyebrow">NEW WORKSPACE ITEM</div><h2 id="modal-title">Create a project</h2><p>Give your project a home in DevAtlas.</p></div><button className="modal-close" onClick={onClose} aria-label="Close dialog">×</button></div>
        <form onSubmit={submit}>
          <label className="field-label">Project name <span>*</span><input autoFocus value={name} onChange={(event) => { setName(event.target.value); setError('') }} placeholder="e.g. My next big idea" maxLength={60} /></label>
          <label className="field-label">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What are you building?" rows={3} maxLength={240} /></label>
          <div className="form-row"><label className="field-label">Status<select value={status} onChange={(event) => setStatus(event.target.value as ProjectStatus)}><option>Planning</option><option>In progress</option><option>Paused</option></select></label><label className="field-label">Technologies<input value={technologies} onChange={(event) => setTechnologies(event.target.value)} placeholder="React, TypeScript" /><small>Separate with commas</small></label></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">Create project <span>→</span></button></div>
        </form>
      </section>
    </div>
  )
}

export default App