import {useWorkspaceTheme} from './lib/useWorkspaceTheme'
import type {ThemePreference} from './lib/useWorkspaceTheme'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AccountDialog } from './features/account/AccountDialog'
import { useAccount } from './features/account/useAccount'
import { GraphAccountGate, GraphStartDialog, guestChosen, rememberGuest, rememberGraphDestination, readGraphDestination, clearGraphDestination, type GraphDestination } from './features/account/GraphAccountGate'
import { LandingPage } from './features/landing/LandingPage'
import { WorkspaceNavigation } from './features/workspace/WorkspaceNavigation'
import { ProjectCard } from './features/projects/ProjectCard'
import { ProjectFormModal } from './features/projects/ProjectFormModal'
import { ProjectBackupControls } from './features/projects/ProjectBackupControls'
import { AtlasGraph } from './features/graph/AtlasGraph'
import { KnowledgeLibrary } from './features/knowledge/KnowledgeLibrary'
import { TechnologyTracker } from './features/technologies/TechnologyTracker'
import { Timeline } from './features/timeline/Timeline'
import { WorkspaceHealth } from './features/recovery/WorkspaceHealth'
import { PrePushAtlas } from './features/pre-push/PrePushAtlas'
import { Connections } from './features/connections/Connections'
import { GitHistoryAtlas } from './features/git-history/GitHistoryAtlas'
import { FullStackAtlas } from './features/full-stack/FullStackAtlas'
import { CodeAtlas } from './features/code-atlas/CodeAtlas'
import { createProject, loadInitialWorkspace, saveProjects } from './lib/projectStorage'
import type { NewProject, Project } from './types/project'


function App() {
  const isDesktop = Boolean(window.devAtlasConnections)
  const theme = useWorkspaceTheme()
  const account = useAccount()
  const [resumeDestination] = useState(() => account.callback && !isDesktop ? readGraphDestination() : null)
  const [resumeNotice, setResumeNotice] = useState(Boolean(resumeDestination))
  const [guest, setGuest] = useState(guestChosen)
  const pendingGraph = useRef<{ destination: GraphDestination; action: () => void } | null>(null)
  const [graphPrompt, setGraphPrompt] = useState(false)
  const [graphAccount, setGraphAccount] = useState(Boolean(resumeDestination))
  const [showAccount, setShowAccount] = useState(() => !isDesktop && account.callback)
  const accountLabel = account.user ? 'Account' : 'Sign in'
  const openAccount = isDesktop ? undefined : () => setShowAccount(true)
  const [showLanding, setShowLanding] = useState(() => !isDesktop && !resumeDestination && !['#workspace', '#overview'].includes(window.location.hash))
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
  function requestGraph(destination: GraphDestination, action: () => void) {
    if (isDesktop || account.user || guest || guestChosen()) { action(); return }
    if (pendingGraph.current) return
    pendingGraph.current = { destination, action }
    setGraphPrompt(true)
  }
  function cancelGraph() {
    pendingGraph.current = null
    clearGraphDestination()
    setGraphPrompt(false); setGraphAccount(false); setShowAccount(false)
  }
  function continueGraph(asGuest: boolean) {
    if (asGuest) { setGuest(true); rememberGuest() }
    const pending = pendingGraph.current
    pendingGraph.current = null
    clearGraphDestination()
    setGraphPrompt(false); setGraphAccount(false); setShowAccount(false)
    if (pending) pending.action()
    else { openWorkspace() }
  }
  function signInForGraph() {
    if (account.user) { continueGraph(false); return }
    if (pendingGraph.current) rememberGraphDestination(pendingGraph.current.destination)
    setGraphPrompt(false); setGraphAccount(true); setShowAccount(true)
  }
  return <GraphAccountGate.Provider value={requestGraph}>
    {showLanding ? <LandingPage onOpenWorkspace={openWorkspace} onAccount={openAccount} accountLabel={accountLabel} /> : <Workspace initialNav={resumeDestination ?? undefined} resumeNotice={resumeNotice} onDismissResume={() => setResumeNotice(false)} theme={theme} onAccount={openAccount} accountLabel={accountLabel} onHome={isDesktop ? undefined : () => { window.location.hash = ''; setShowLanding(true); window.scrollTo(0, 0) }} />}
    {graphPrompt && !isDesktop && <GraphStartDialog dark={theme.dark} signedIn={Boolean(account.user)} canSignIn={Boolean(account.client)} onSignIn={signInForGraph} onGuest={() => continueGraph(true)} onCancel={cancelGraph}/>}
    {(showAccount || account.recovery) && !isDesktop && <AccountDialog account={account} graphMode={graphAccount} dark={showLanding || theme.dark} onClose={() => { if (graphAccount) cancelGraph(); else setShowAccount(false); account.setRecovery(false) }} onWorkspace={() => { if (graphAccount) continueGraph(!account.user); else { setShowAccount(false); openWorkspace() } }} />}
  </GraphAccountGate.Provider>
}

function Workspace({onHome, theme, onAccount, accountLabel, initialNav, resumeNotice, onDismissResume}: {onHome?: () => void; theme: ReturnType<typeof useWorkspaceTheme>; onAccount?: () => void; accountLabel: string; initialNav?: GraphDestination; resumeNotice: boolean; onDismissResume: () => void}) {
  const [initialWorkspace] = useState(() => loadInitialWorkspace([]))
  const [projects, setProjects] = useState<Project[]>(initialWorkspace.projects)
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [activeNav, setActiveNav] = useState(initialNav ?? 'Overview')
  const [visited, setVisited] = useState<string[]>(() => initialNav === 'Code Atlas' || initialNav === 'Full-stack Atlas' ? [initialNav] : [])
  const [storageWritable,setStorageWritable] = useState(initialWorkspace.storageAvailable)
  const [notice, setNotice] = useState('')
  const [storageSaved, setStorageSaved] = useState(initialWorkspace.storageAvailable)

  useEffect(() => {
    if (!storageWritable) {
      setStorageSaved(false)
      return
    }
    setStorageSaved(saveProjects(projects))
  }, [projects, storageWritable])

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

  function navigate(id:string) {
    setActiveNav(id)
    if (id === 'Code Atlas' || id === 'Full-stack Atlas') setVisited(current=>current.includes(id)?current:[...current,id])
    window.scrollTo({top:0,behavior:'instant'})
  }

  function openCreate() {
    if(!storageWritable){navigate("Storage Health");return}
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
    if(!storageWritable){navigate("Storage Health");return}
    const confirmed = window.confirm(`Delete “${project.name}” from this browser workspace?`)
    if (!confirmed) return
    setProjects((current) => current.filter((item) => item.id !== project.id))
    setNotice(`“${project.name}” was deleted.`)
  }

  const inProgressCount = projects.filter((project) => project.status === 'In progress').length
  const uniqueTechnologyCount = new Set(projects.flatMap((project) => project.technologies.map((technology) => technology.trim().toLowerCase()).filter(Boolean))).size
  const pageTitles: Record<string, string> = {
    Overview: 'Your workspace',
    Projects: 'Your projects',
    'Atlas Graph': 'See how it connects.',
    'Code Atlas': 'Explore your software visually.',
    'Full-stack Atlas': 'Trace your application layers.',
    'Git History': 'Explore local repository history.',
    Connections: 'Connect your tools.',
    'Pre-push Risk': 'Review potential changes before pushing.',
    'Knowledge Library': 'Your knowledge, organised.',
    'Technology Tracker': 'Your technology stack, mapped.',
    Timeline: 'Plan what comes next.',
    'Storage Health': 'Protect your workspace data.',
  }
  const pageSubtitles: Record<string, string> = {
    Overview: 'Start with a repository or a project.',
    Projects: 'Manage your local project collection.',
    'Atlas Graph': 'Explore the connections between projects and technologies.',
    'Code Atlas': 'A Blueprint-inspired canvas for understanding code architecture.',
    'Full-stack Atlas': 'Inspect source-backed API, service and data relationships.',
    'Git History': 'Inspect locally captured commits and observed reference changes.',
    Connections: 'Authorize GitHub, Supabase or Firebase on demand.',
    'Pre-push Risk': 'Open an explicitly generated local advisory.',
    'Knowledge Library': 'Collect technical notes and connect them to your projects.',
    'Technology Tracker': 'Explore technologies across all your projects.',
    Timeline: 'Turn project ideas into dated, trackable milestones.',
    'Storage Health': 'Check what this browser can safely read and how to recover it.',
  }
  const isProjects = activeNav === 'Projects'
  const isOverview = activeNav === 'Overview'

  return (
    <div className="app-shell" data-theme={theme.dark?"dark":"light"}>
      <WorkspaceNavigation active={activeNav} onSelect={navigate} projectCount={projects.length} onHome={onHome}/>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <strong>{activeNav}</strong></div>
          <div className="topbar-right">
            <label className="workspace-theme"><span aria-hidden="true">{theme.dark?"☾":"☀"}</span><select aria-label="Color theme" value={theme.preference} onChange={e=>theme.setPreference(e.target.value as ThemePreference)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
            <button type="button" className="secondary-button workspace-data-button" onClick={()=>navigate('Storage Health')}>Storage &amp; backup</button>
            {onAccount && <button type="button" className="secondary-button account-entry" onClick={onAccount}>{accountLabel}</button>}
            <span className={storageSaved ? "status-pill" : "status-pill storage-warning"} role="status" title={storageSaved?'Projects saved locally':'Projects not safely saved'}><i /> {storageSaved ? "Projects saved" : "Not saved"}</span>
          </div>
        </header>

        <div className="content">
          <section className="welcome-row">
            <div>
              <h1>{pageTitles[activeNav] ?? pageTitles.Overview}</h1>
              <p className="subtitle">{pageSubtitles[activeNav] ?? pageSubtitles.Overview}</p>
            </div>
            {isProjects && <button className="primary-button" onClick={openCreate}><span>＋</span> New project</button>}
          </section>

          {resumeNotice && <div className="notice" role="status"><span>Continue graph creation here. If the sign-in redirect cleared your selection, choose the source or reconnect the provider again.</span><button type="button" aria-label="Dismiss graph resume message" onClick={onDismissResume}>×</button></div>}
          {!storageWritable&&<div className="notice workspace-alert" role="alert">Some project data cannot be read safely. Automatic saving is paused to protect it. <button onClick={()=>navigate('Storage Health')}>Storage &amp; recovery</button></div>}
          {isOverview&&<>
            <section className="workspace-start" aria-label="Start exploring">
              <button className="workspace-start-card workspace-start-primary" data-quick="Code Atlas" onClick={()=>navigate('Code Atlas')}><span className="start-icon" aria-hidden="true">⌘</span><div><strong>Explore a repository</strong><p>Import files or a public GitHub repository, then inspect verified imports.</p></div><span className="start-arrow" aria-hidden="true">→</span></button>
              <button className="workspace-start-card" data-quick="Full-stack Atlas" onClick={()=>navigate('Full-stack Atlas')}><span className="start-icon" aria-hidden="true">⇄</span><div><strong>Trace application layers</strong><p>Follow supported frontend, API, service and database connections.</p></div><span className="start-arrow" aria-hidden="true">→</span></button>
            </section>
            <button type="button" className="workspace-connections-link" onClick={()=>navigate('Connections')}><span aria-hidden="true">◇</span><span>Connect GitHub, Supabase or Firebase</span><span aria-hidden="true">→</span></button>
            <section className="stats-grid workspace-stats" aria-label="Workspace summary">
              <article className="stat-card"><span>Total projects</span><strong>{projects.length}</strong></article>
              <article className="stat-card"><span>In progress</span><strong>{inProgressCount}</strong></article>
              <article className="stat-card"><span>Technologies</span><strong>{uniqueTechnologyCount}</strong></article>
            </section>
          </>}
          {visited.includes('Code Atlas')&&<div hidden={activeNav!=='Code Atlas'} className="retained-view"><CodeAtlas/></div>}
          {visited.includes('Full-stack Atlas')&&<div hidden={activeNav!=='Full-stack Atlas'} className="retained-view"><FullStackAtlas dark={theme.dark}/></div>}

          {activeNav === 'Atlas Graph' ? (
            <AtlasGraph projects={projects} />
          ) : activeNav === 'Code Atlas' || activeNav === 'Full-stack Atlas' ? (
            null
          ) : activeNav === 'Git History' ? (
            <GitHistoryAtlas />
          ) : activeNav === 'Connections' ? (
            <Connections />
          ) : activeNav === 'Pre-push Risk' ? (
            <PrePushAtlas />
          ) : activeNav === 'Knowledge Library' ? (
            <KnowledgeLibrary projects={projects} />
          ) : activeNav === 'Technology Tracker' ? (
            <TechnologyTracker projects={projects} />
          ) : activeNav === 'Timeline' ? (
            <Timeline projects={projects} />
          ) : activeNav === 'Storage Health' ? (
            <><section className="backup-section"><div><h2>Workspace backup</h2><p>Export a JSON backup or restore a known-good file. Review replacement confirmation before importing.</p></div><ProjectBackupControls projects={projects} projectStorageAvailable={storageWritable} onRestore={(restored) => { setStorageWritable(true);setProjects(restored);setNotice('Workspace backup restored successfully.');navigate('Overview') }} /></section><WorkspaceHealth projects={projects} projectStorageAvailable={storageWritable&&storageSaved} /></>
          ) : (
            <section className="projects-section">
              <div className="section-heading">
                <div><h2>{isOverview?'Recent projects':'All projects'}</h2><p>{isOverview?'Your local project collection.':'Find and manage your projects.'}</p></div>
                {isOverview?<button className="secondary-button" onClick={()=>navigate('Projects')}>View projects →</button>:<label className="search-box"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search projects..." aria-label="Search projects" /></label>}
              </div>

              {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}

              {(isOverview?projects:filteredProjects).length === 0 ? (
                <div className="empty-state"><div className="empty-icon">⌕</div><h3>{projects.length?'No projects found':'Start your first project'}</h3><p>{projects.length?'Try another search.':'Add a project to organise notes, technologies and milestones.'}</p><button className="secondary-button" onClick={() => { setSearch(''); openCreate() }}>Create a project</button></div>
              ) : (
                <div className="project-grid">
                  {(isOverview?projects.slice().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,3):filteredProjects).map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      onEdit={() => { if(!storageWritable){navigate("Storage Health");return} setShowCreate(false); setEditingProject(project) }}
                      onDelete={() => handleDelete(project)}
                    />
                  ))}
                  {!isOverview&&<button className="add-project-card" onClick={openCreate}><span className="add-circle">＋</span><strong>Create a project</strong><small>Start mapping your next idea</small></button>}
                </div>
              )}
            </section>
          )}

          <footer className="page-footer"><span>DevAtlas</span><span>Local-first</span></footer>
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

