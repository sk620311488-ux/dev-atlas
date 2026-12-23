import { useEffect, useMemo, useState } from 'react'
import { LandingPage } from './features/landing/LandingPage'
import { DownloadAndWaitlist } from './features/waitlist/DownloadAndWaitlist'
import { ProjectCard } from './features/projects/ProjectCard'
import { ProjectFormModal } from './features/projects/ProjectFormModal'
import { ProjectBackupControls } from './features/projects/ProjectBackupControls'
import { AtlasGraph } from './features/graph/AtlasGraph'
import { KnowledgeLibrary } from './features/knowledge/KnowledgeLibrary'
import { TechnologyTracker } from './features/technologies/TechnologyTracker'
import { Timeline } from './features/timeline/Timeline'
import { WorkspaceHealth } from './features/recovery/WorkspaceHealth'
import { PrePushAtlas } from './features/pre-push/PrePushAtlas'
import { BackendAccess } from './features/backend/BackendAccess'
import { AuthorizedGithubAtlas } from './features/authorized-github/AuthorizedGithubAtlas'
import { GitHistoryAtlas } from './features/git-history/GitHistoryAtlas'
import { FullStackAtlas } from './features/full-stack/FullStackAtlas'
import { CodeAtlas } from './features/code-atlas/CodeAtlas'
import { createProject, loadInitialWorkspace, saveProjects } from './lib/projectStorage'
import type { NewProject, Project } from './types/project'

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
  const isDesktop = Boolean(window.devAtlasConnections)
  const [showLanding, setShowLanding] = useState(() => !isDesktop && !['#workspace', '#overview'].includes(window.location.hash))
  useEffect(() => {
    if (isDesktop) return
    const onHashChange = () => {
      const hash = window.location.hash
      // Section anchors on the public landing page must not open the workspace.
      if (hash === '#workspace' || hash === '#overview') setShowLanding(false)
      else if (hash === '' || hash === '#install' || hash === '#devatlas-waitlist') setShowLanding(true)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [isDesktop])
  function openWorkspace() {
    window.location.hash = 'workspace'
    setShowLanding(false)
    window.scrollTo(0, 0)
  }
  return showLanding ? <LandingPage onOpenWorkspace={openWorkspace} /> : <Workspace onHome={isDesktop ? undefined : () => { window.location.hash = ''; setShowLanding(true); window.scrollTo(0, 0) }} />
}

function Workspace({onHome}: {onHome?: () => void}) {
  const [initialWorkspace] = useState(() => loadInitialWorkspace(starterProjects))
  const [projects, setProjects] = useState<Project[]>(initialWorkspace.projects)
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [activeNav, setActiveNav] = useState('Overview')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [storageSaved, setStorageSaved] = useState(initialWorkspace.storageAvailable)

  useEffect(() => {
    if (!initialWorkspace.storageAvailable) {
      setStorageSaved(false)
      return
    }
    setStorageSaved(saveProjects(projects))
  }, [projects, initialWorkspace.storageAvailable])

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

  function openCreate() {
    setEditingProject(null)
    setShowCreate(true)
  }

  function handleSave(input: NewProject) {
    if (editingProject) {
      setProjects((current) => current.map((project) =>
        project.id === editingProject.id
          ? { ...project, ...input, updatedAt: new Date().toISOString() }
          : project,
      ))
      setNotice(`“${input.name}” was updated.`)
    } else {
      const project = createProject(input)
      setProjects((current) => [project, ...current])
      setNotice(`“${project.name}” was added to your workspace.`)
    }
    setShowCreate(false)
    setEditingProject(null)
  }

  function closeProjectForm() {
    setShowCreate(false)
    setEditingProject(null)
  }

  function handleDelete(project: Project) {
    const confirmed = window.confirm(`Delete “${project.name}” from this browser workspace?`)
    if (!confirmed) return
    setProjects((current) => current.filter((item) => item.id !== project.id))
    setNotice(`“${project.name}” was deleted.`)
  }

  const inProgressCount = projects.filter((project) => project.status === 'In progress').length
  const uniqueTechnologyCount = new Set(projects.flatMap((project) => project.technologies.map((technology) => technology.trim().toLowerCase()).filter(Boolean))).size
  const pageTitles: Record<string, string> = {
    Overview: 'Good to see you.',
    Projects: 'Your projects',
    'Atlas Graph': 'See how it connects.',
    'Code Atlas': 'Explore your software visually.',
    'Full-stack Atlas': 'Trace your application layers.',
    'Git History': 'Explore local repository history.',
    'Authorized GitHub': 'Inspect an authorized repository.',
    'Backend Access': 'Connect a backend provider.',
    'Pre-push Risk': 'Review potential changes before pushing.',
    'Knowledge Library': 'Your knowledge, organised.',
    'Technology Tracker': 'Your technology stack, mapped.',
    Timeline: 'Plan what comes next.',
    'Storage Health': 'Protect your workspace data.',
  }
  const pageSubtitles: Record<string, string> = {
    Overview: 'Your development world, in one place.',
    Projects: 'Keep every build, idea, and technical detail organised.',
    'Atlas Graph': 'Explore the connections between projects and technologies.',
    'Code Atlas': 'A Blueprint-inspired canvas for understanding code architecture.',
    'Full-stack Atlas': 'Inspect source-backed API, service and data relationships.',
    'Git History': 'Inspect locally captured commits and observed reference changes.',
    'Authorized GitHub': 'Connect or open a local authorized GitHub graph.',
    'Backend Access': 'Optional read-only provider metadata.',
    'Pre-push Risk': 'Open an explicitly generated local advisory.',
    'Knowledge Library': 'Collect technical notes and connect them to your projects.',
    'Technology Tracker': 'Explore technologies across all your projects.',
    Timeline: 'Turn project ideas into dated, trackable milestones.',
    'Storage Health': 'Check what this browser can safely read and how to recover it.',
  }
  const hideNewProject = ['Atlas Graph', 'Code Atlas', 'Full-stack Atlas', 'Git History', 'Authorized GitHub', 'Backend Access', 'Pre-push Risk', 'Knowledge Library', 'Technology Tracker', 'Timeline', 'Storage Health'].includes(activeNav)

  return (
    <div className="app-shell">
      <aside className={`sidebar${mobileNavOpen ? " mobile-nav-open" : ""}`}>
        <a className="brand" href="#overview" onClick={() => { setActiveNav('Overview'); setMobileNavOpen(false) }}>
          <span className="brand-mark">D</span>
          <span className="brand-copy"><strong>devatlas</strong><small>DEVELOPER WORKSPACE</small></span>
        </a>
        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={mobileNavOpen}
          aria-controls="primary-navigation"
          onClick={() => setMobileNavOpen((open) => !open)}
        >
          <span aria-hidden="true">{mobileNavOpen ? '×' : '☰'}</span>
          <span>{mobileNavOpen ? 'Close' : 'Menu'}</span>
        </button>

        <div className="workspace-label">WORKSPACE</div>
        <nav id="primary-navigation" className="nav-list" aria-label="Main navigation">
          <button className={activeNav === 'Overview' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Overview'); setMobileNavOpen(false) }}>
            <span className="nav-icon">⌂</span> Overview
          </button>
          <button className={activeNav === 'Projects' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Projects'); setMobileNavOpen(false) }}>
            <span className="nav-icon">▦</span> Projects <span className="nav-count">{projects.length}</span>
          </button>
          <button className={activeNav === 'Atlas Graph' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Atlas Graph'); setMobileNavOpen(false) }}>
            <span className="nav-icon">◇</span> Atlas Graph
          </button>
          <button className={activeNav === 'Code Atlas' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Code Atlas'); setMobileNavOpen(false) }}>
            <span className="nav-icon">⌘</span> Code Atlas <span className="soon">NEW</span>
          </button>
          <button className={activeNav === 'Full-stack Atlas' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Full-stack Atlas'); setMobileNavOpen(false) }}>
            <span className="nav-icon">⇄</span> Full-stack Atlas
          </button>
          <button className={activeNav === 'Git History' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Git History'); setMobileNavOpen(false) }}>
            <span className="nav-icon">◷</span> Git History
          </button>
          <button className={activeNav === 'Authorized GitHub' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Authorized GitHub'); setMobileNavOpen(false) }}>
            <span className="nav-icon">◇</span> Authorized GitHub
          </button>
          <button className={activeNav === 'Backend Access' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Backend Access'); setMobileNavOpen(false) }}>
            <span className="nav-icon">▤</span> Backend Access
          </button>
          <button className={activeNav === 'Pre-push Risk' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Pre-push Risk'); setMobileNavOpen(false) }}>
            <span className="nav-icon">↗</span> Pre-push Risk
          </button>
          <button className={activeNav === 'Knowledge Library' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Knowledge Library'); setMobileNavOpen(false) }}>
            <span className="nav-icon">▤</span> Knowledge Library
          </button>
          <button className={activeNav === 'Technology Tracker' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Technology Tracker'); setMobileNavOpen(false) }}>
            <span className="nav-icon">⌘</span> Technology Tracker
          </button>
          <button className={activeNav === 'Timeline' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Timeline'); setMobileNavOpen(false) }}>
            <span className="nav-icon">◷</span> Timeline
          </button>
          <button className={activeNav === 'Storage Health' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav('Storage Health'); setMobileNavOpen(false) }}>
            <span className="nav-icon">♡</span> Storage Health
          </button>
        </nav>

        <div className="sidebar-bottom">
          {onHome && <button type="button" className="nav-item" onClick={onHome}>← Product &amp; downloads</button>}
          <div className="local-card">
            <span className="local-dot" />
            <div><strong>Local workspace</strong><small>Your projects stay in this browser</small></div>
          </div>
          <div className="sidebar-version">DEVATLAS <span>v0.3.0</span></div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <strong>{activeNav}</strong></div>
          <div className="topbar-right"><ProjectBackupControls projects={projects} onRestore={(restored) => { setProjects(restored); setActiveNav('Overview'); setNotice('Workspace backup restored successfully.') }} /><span className={storageSaved ? "status-pill" : "status-pill storage-warning"} role="status"><i /> {storageSaved ? "All changes saved locally" : "Changes are not saved"}</span><div className="avatar">SK</div></div>
        </header>

        <div className="content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow">YOUR DEVELOPMENT WORKSPACE</div>
              <h1>{pageTitles[activeNav] ?? pageTitles.Overview}</h1>
              <p className="subtitle">{pageSubtitles[activeNav] ?? pageSubtitles.Overview}</p>
            </div>
            {!hideNewProject && <button className="primary-button" onClick={openCreate}><span>＋</span> New project</button>}
          </section>

          {activeNav === 'Overview' && <div className="full-stack-actions" aria-label="Provider connections"><button className="secondary-button" onClick={()=>setActiveNav('Authorized GitHub')}>Connect GitHub</button><button className="secondary-button" onClick={()=>setActiveNav('Backend Access')}>Connect Supabase / Firebase</button></div>}
          <section className="stats-grid" aria-label="Workspace summary">
            <article className="stat-card"><div className="stat-top"><span>Total projects</span><span className="stat-symbol">▦</span></div><strong>{projects.length.toString().padStart(2, '0')}</strong><small>Across your workspace</small></article>
            <article className="stat-card"><div className="stat-top"><span>In progress</span><span className="stat-symbol green">↗</span></div><strong>{inProgressCount.toString().padStart(2, '0')}</strong><small>Projects being built</small></article>
            <article className="stat-card"><div className="stat-top"><span>Technologies</span><span className="stat-symbol purple">⌘</span></div><strong>{uniqueTechnologyCount.toString().padStart(2, '0')}</strong><small>Unique tools and frameworks</small></article>
          </section>

          {activeNav === 'Atlas Graph' ? (
            <AtlasGraph projects={projects} />
          ) : activeNav === 'Code Atlas' ? (
            <CodeAtlas />
          ) : activeNav === 'Full-stack Atlas' ? (
            <FullStackAtlas />
          ) : activeNav === 'Git History' ? (
            <GitHistoryAtlas />
          ) : activeNav === 'Authorized GitHub' ? (
            <AuthorizedGithubAtlas />
          ) : activeNav === 'Backend Access' ? (
            <BackendAccess />
          ) : activeNav === 'Pre-push Risk' ? (
            <PrePushAtlas />
          ) : activeNav === 'Knowledge Library' ? (
            <KnowledgeLibrary projects={projects} />
          ) : activeNav === 'Technology Tracker' ? (
            <TechnologyTracker projects={projects} />
          ) : activeNav === 'Timeline' ? (
            <Timeline projects={projects} />
          ) : activeNav === 'Storage Health' ? (
            <WorkspaceHealth projects={projects} projectStorageAvailable={initialWorkspace.storageAvailable} />
          ) : (
            <section className="projects-section">
              <div className="section-heading">
                <div><h2>Recent projects</h2><p>Your latest work, all together.</p></div>
                <label className="search-box"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search projects..." aria-label="Search projects" /></label>
              </div>

              {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}

              {filteredProjects.length === 0 ? (
                <div className="empty-state"><div className="empty-icon">⌕</div><h3>No projects found</h3><p>Try another search or create a new project.</p><button className="secondary-button" onClick={() => { setSearch(''); openCreate() }}>Create a project</button></div>
              ) : (
                <div className="project-grid">
                  {filteredProjects.map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      onEdit={() => { setShowCreate(false); setEditingProject(project) }}
                      onDelete={() => handleDelete(project)}
                    />
                  ))}
                  <button className="add-project-card" onClick={openCreate}><span className="add-circle">＋</span><strong>Create a project</strong><small>Start mapping your next idea</small></button>
                </div>
              )}
            </section>
          )}

          {!window.devAtlasConnections && <DownloadAndWaitlist />}
          <footer className="page-footer"><span>DEVATLAS — BUILT FOR THE WAY YOU BUILD.</span><span>LOCAL-FIRST <b>·</b> NO AI DEPENDENCY</span></footer>
        </div>
      </main>

      {(showCreate || editingProject) && (
        <ProjectFormModal
          initialProject={editingProject ?? undefined}
          onClose={closeProjectForm}
          onSave={handleSave}
        />
      )}
    </div>
  )
}

export default App

