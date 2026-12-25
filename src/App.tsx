import {useWorkspaceTheme} from './lib/useWorkspaceTheme'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AccountDialog } from './features/account/AccountDialog'
import { useAccount } from './features/account/useAccount'
import { GraphAccountGate, GraphStartDialog, guestChosen, rememberGuest, rememberGraphDestination, readGraphDestination, clearGraphDestination, useGraphGate, type GraphDestination } from './features/account/GraphAccountGate'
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
import { Connections, type ConnectionProvider } from './features/connections/Connections'
import { AuthorizedGithubAtlas } from './features/authorized-github/AuthorizedGithubAtlas'
import { BackendAccess } from './features/backend/BackendAccess'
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
  const gate=useGraphGate()
  const initialView = initialNav?.startsWith('Code Atlas') ? 'Code Atlas' : initialNav?.startsWith('Full-stack Atlas') ? 'Full-stack Atlas' : initialNav ?? 'Overview'
  const initialGithub = initialNav === 'Code Atlas GitHub' || initialNav === 'Full-stack Atlas GitHub'
  const [activeNav, setActiveNav] = useState<string>(initialView)
  const [visited, setVisited] = useState<string[]>(() => initialView === 'Code Atlas' || initialView === 'Full-stack Atlas' ? [initialView] : [])
  const [codeSource,setCodeSource]=useState<'local'|'github'>(initialGithub?'github':'local')
  const [fullSource,setFullSource]=useState<'local'|'github'>(initialGithub?'github':'local')
  const [repoActive,setRepoActive]=useState(initialGithub)
  const [repoIdentity,setRepoIdentity]=useState('')
  const [connectionProvider,setConnectionProvider]=useState<ConnectionProvider|null>(null)
  const [backendOpen,setBackendOpen]=useState(initialNav==='Full-stack Atlas backend')
  const backendPanelRef=useRef<HTMLElement>(null)
  const backendButtonRef=useRef<HTMLButtonElement>(null)
  const backendJumpRef=useRef(false)
  useEffect(()=>{
    if(backendOpen&&backendJumpRef.current&&activeNav==='Full-stack Atlas'){
      backendJumpRef.current=false
      backendPanelRef.current?.focus({preventScroll:true})
      backendPanelRef.current?.scrollIntoView({block:'start'})
    }
  },[backendOpen,activeNav])
  function openBackend(){
    if(backendOpen){backendPanelRef.current?.focus({preventScroll:true});backendPanelRef.current?.scrollIntoView({block:'start'});return}
    backendJumpRef.current=true;setBackendOpen(true)
  }
  function closeBackend(){setBackendOpen(false);backendButtonRef.current?.focus()}
  const graphTools = ['Code Atlas','Full-stack Atlas','Connections']
  const repoVisible = (activeNav==='Code Atlas'&&codeSource==='github')||(activeNav==='Full-stack Atlas'&&fullSource==='github')||(activeNav==='Connections'&&connectionProvider==='github')
  const repoMode=activeNav==='Code Atlas'?'code':activeNav==='Full-stack Atlas'?'full-stack':'connections'
  function activateRepository(){setRepoActive(true);setCodeSource('github');setFullSource('github')}
  function chooseConnection(provider:ConnectionProvider|null){
    if(connectionProvider==='github'&&provider!== 'github'){setRepoActive(false);setRepoIdentity('');setCodeSource('local');setFullSource('local')}
    setConnectionProvider(provider)
    if(provider==='github')activateRepository()
  }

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
    if(!graphTools.includes(id)){setRepoActive(false);setRepoIdentity('');setConnectionProvider(null);setCodeSource('local');setFullSource('local');setBackendOpen(false)}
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
    'Code Atlas': 'Explore local, public or authorized private repositories.',
    'Full-stack Atlas': 'Trace source-backed application layers and inspect connected backend metadata.',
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
            <div className="workspace-theme-control" aria-label="Color theme">
              <button type="button" className="secondary-button theme-toggle" aria-label={theme.dark?'Switch to light mode':'Switch to dark mode'} aria-pressed={theme.dark} onClick={()=>theme.setPreference(theme.dark?'light':'dark')}><span aria-hidden="true">{theme.dark?'☀':'☾'}</span><span>{theme.dark?'Light':'Dark'}</span></button>
              <button type="button" className="secondary-button theme-auto" aria-label="Use system theme" aria-pressed={theme.preference==='system'} onClick={()=>theme.setPreference('system')}>Auto</button>
            </div>
            <a className="secondary-button workspace-star" href="https://github.com/skdevforge/dev-atlas" target="_blank" rel="noopener noreferrer" aria-label="Star on GitHub"><span aria-hidden="true">☆</span><span>Star<span className="star-long"> on GitHub</span></span></a>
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
              <button className="workspace-start-card workspace-start-primary" data-quick="Code Atlas" onClick={()=>navigate('Code Atlas')}><span className="start-icon" aria-hidden="true">⌘</span><div><strong>Explore a repository</strong><p>Import local files, public repositories or authorized private GitHub repos.</p></div><span className="start-arrow" aria-hidden="true">→</span></button>
              <button className="workspace-start-card" data-quick="Full-stack Atlas" onClick={()=>navigate('Full-stack Atlas')}><span className="start-icon" aria-hidden="true">⇄</span><div><strong>Trace application layers</strong><p>Choose GitHub or local source, then inspect an optional Supabase or Firebase backend.</p></div><span className="start-arrow" aria-hidden="true">→</span></button>
            </section>
            <button type="button" className="workspace-connections-link" onClick={()=>navigate('Connections')}><span aria-hidden="true">◇</span><span>Connect GitHub, Supabase or Firebase</span><span aria-hidden="true">→</span></button>
            <section className="stats-grid workspace-stats" aria-label="Workspace summary">
              <article className="stat-card"><span>Total projects</span><strong>{projects.length}</strong></article>
              <article className="stat-card"><span>In progress</span><strong>{inProgressCount}</strong></article>
              <article className="stat-card"><span>Technologies</span><strong>{uniqueTechnologyCount}</strong></article>
            </section>
          </>}
          {activeNav==='Code Atlas'&&<section className="graph-source-bar" aria-label="Code Atlas source">
            <div className="graph-source-tabs" role="group" aria-label="Repository source">
              <button type="button" aria-pressed={codeSource==='local'} onClick={()=>setCodeSource('local')}>Local / public repo</button>
              <button type="button" aria-pressed={codeSource==='github'} onClick={activateRepository}>Private GitHub repo</button>
            </div>
            {repoIdentity&&<span className="graph-source-status"><i/> Repository snapshot · {repoIdentity}</span>}
          </section>}
          {activeNav==='Full-stack Atlas'&&<section className="graph-source-bar" aria-label="Full-stack Atlas connections">
            <div className="graph-source-tabs" role="group" aria-label="Architecture source">
              <button type="button" aria-pressed={fullSource==='local'} onClick={()=>setFullSource('local')}>Local files</button>
              <button type="button" aria-pressed={fullSource==='github'} onClick={activateRepository}>GitHub repository</button>
            </div>
            <button ref={backendButtonRef} type="button" className={backendOpen?'primary-button graph-backend-toggle':'secondary-button graph-backend-toggle'} aria-expanded={backendOpen} onClick={openBackend}>{backendOpen?'View backend':'Connect backend'} <span aria-hidden="true">{backendOpen?'↓':'+'}</span></button>
            {repoIdentity&&fullSource==='github'&&<span className="graph-source-status"><i/> {repoIdentity}</span>}
          </section>}
          {visited.includes('Code Atlas')&&<div hidden={activeNav!=='Code Atlas'||codeSource!=='local'} className="retained-view"><CodeAtlas/></div>}
          {visited.includes('Full-stack Atlas')&&<div hidden={activeNav!=='Full-stack Atlas'||fullSource!=='local'} className="retained-view"><FullStackAtlas dark={theme.dark}/></div>}

          {activeNav === 'Atlas Graph' ? (
            <AtlasGraph projects={projects} />
          ) : activeNav === 'Code Atlas' || activeNav === 'Full-stack Atlas' ? (
            null
          ) : activeNav === 'Git History' ? (
            <GitHistoryAtlas />
          ) : activeNav === 'Connections' ? (
            <Connections selected={connectionProvider} onSelect={chooseConnection} />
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

          {repoActive&&graphTools.includes(activeNav)&&<div hidden={!repoVisible} className="retained-view connected-repository-view">
            <GraphAccountGate.Provider value={(_destination,action)=>gate(activeNav==='Code Atlas'?'Code Atlas GitHub':activeNav==='Full-stack Atlas'?'Full-stack Atlas GitHub':'Connections',action)}>
              <AuthorizedGithubAtlas mode={repoMode} onIdentity={setRepoIdentity}/>
            </GraphAccountGate.Provider>
          </div>}
          {graphTools.includes(activeNav)&&backendOpen&&<section ref={backendPanelRef} tabIndex={-1} hidden={activeNav!=='Full-stack Atlas'} className="graph-backend-panel retained-view" aria-label="Connected backend metadata">
            <div className="graph-backend-heading"><div><h2>Backend connection</h2><p>Inspect Supabase or Firebase metadata alongside {fullSource==='github'?(repoIdentity||'your selected repository'):'your local source analysis'}. Project-to-code links are not verified automatically.</p></div><button type="button" className="secondary-button" onClick={closeBackend}>Close backend</button></div>
            <GraphAccountGate.Provider value={(_destination,action)=>gate('Full-stack Atlas backend',action)}>
              <BackendAccess key={fullSource==='github'?'repo:'+repoIdentity:'local'}/>
            </GraphAccountGate.Provider>
          </section>}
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

