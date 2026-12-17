import { useMemo, useState } from 'react'

type AtlasNode = {
  id: string
  title: string
  kind: 'module' | 'file' | 'service' | 'test'
  subtitle: string
  description: string
  x: number
  y: number
  parent?: string
  children?: string[]
}

const nodes: AtlasNode[] = [
  { id: 'app', title: 'Application', kind: 'module', subtitle: 'src/App.tsx', description: 'The application entry and workspace composition. In a real scan, this node will be derived from repository structure.', x: 70, y: 190, children: ['projects', 'knowledge', 'services', 'tests'] },
  { id: 'projects', title: 'Projects', kind: 'module', subtitle: 'Project workspace', description: 'Project creation, editing, listing and local persistence.', x: 390, y: 65, parent: 'app', children: ['project-card', 'project-storage'] },
  { id: 'knowledge', title: 'Knowledge Library', kind: 'module', subtitle: 'Notes and references', description: 'Technical notes and their links to workspace projects.', x: 390, y: 190, parent: 'app', children: ['knowledge-view'] },
  { id: 'services', title: 'Data & Storage', kind: 'service', subtitle: 'Local persistence', description: 'Browser storage and backup services used by workspace features.', x: 390, y: 315, parent: 'app', children: ['project-storage', 'backup'] },
  { id: 'tests', title: 'Quality Checks', kind: 'test', subtitle: 'Automated tests', description: 'Automated checks that help protect important workspace behaviour.', x: 390, y: 440, parent: 'app', children: ['storage-tests'] },
  { id: 'project-card', title: 'ProjectCard.tsx', kind: 'file', subtitle: 'Project UI', description: 'A visual representation of one project and its available actions.', x: 730, y: 35, parent: 'projects' },
  { id: 'project-storage', title: 'projectStorage.ts', kind: 'file', subtitle: 'Persistence layer', description: 'Loads and saves project records in the browser workspace.', x: 730, y: 145, parent: 'services' },
  { id: 'knowledge-view', title: 'KnowledgeLibrary.tsx', kind: 'file', subtitle: 'Knowledge UI', description: 'The screen for creating, searching and managing technical notes.', x: 730, y: 255, parent: 'knowledge' },
  { id: 'backup', title: 'workspaceBackup.ts', kind: 'file', subtitle: 'Import / export', description: 'Validates and restores portable workspace backups.', x: 730, y: 365, parent: 'services' },
  { id: 'storage-tests', title: 'storage tests', kind: 'test', subtitle: 'Regression coverage', description: 'Checks storage behaviour, including malformed and unavailable data.', x: 730, y: 475, parent: 'tests' },
]

const colors: Record<AtlasNode['kind'], string> = {
  module: '#c9f36b',
  file: '#9bc5f5',
  service: '#c1a8ee',
  test: '#f1c27d',
}

export function CodeAtlas() {
  const [selectedId, setSelectedId] = useState('app')
  const [query, setQuery] = useState('')
  const [scale, setScale] = useState(1)
  const [expanded, setExpanded] = useState(true)
  const selected = nodes.find((node) => node.id === selectedId) ?? nodes[0]
  const visibleNodes = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return nodes
    const matching = nodes.filter((node) => [node.title, node.subtitle, node.kind].join(' ').toLowerCase().includes(normalized))
    const related = new Set(matching.map((node) => node.id))
    matching.forEach((node) => { if (node.parent) related.add(node.parent) })
    return nodes.filter((node) => related.has(node.id))
  }, [query])
  const visibleIds = new Set(visibleNodes.map((node) => node.id))
  const connections = nodes.filter((node) => node.parent && visibleIds.has(node.id) && visibleIds.has(node.parent))

  return (
    <section className="code-atlas">
      <div className="code-atlas-heading">
        <div>
          <div className="code-atlas-kicker">CODE ATLAS / CANVAS PREVIEW</div>
          <h2>Explore how software fits together.</h2>
          <p>This is a sample architecture map. Repository scanning will power real nodes in a later step.</p>
        </div>
        <span className="demo-indicator"><i /> DEMO DATA</span>
      </div>

      <div className="atlas-workbench">
        <div className="atlas-toolbar">
          <label className="atlas-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a module, file or test..." aria-label="Search Code Atlas nodes" /></label>
          <div className="atlas-tools">
            <button type="button" onClick={() => setScale((value) => Math.max(0.7, Number((value - 0.1).toFixed(1))))} aria-label="Zoom out">−</button>
            <span>{Math.round(scale * 100)}%</span>
            <button type="button" onClick={() => setScale((value) => Math.min(1.4, Number((value + 0.1).toFixed(1))))} aria-label="Zoom in">＋</button>
            <button type="button" onClick={() => { setScale(1); setQuery(''); setSelectedId('app') }}>Reset</button>
          </div>
        </div>

        <div className="atlas-canvas-wrap">
          <div className="atlas-canvas" style={{ transform: `scale(${scale})` }}>
            <div className="atlas-lane-label" style={{ left: 75 }}>APPLICATION</div>
            <div className="atlas-lane-label" style={{ left: 395 }}>FEATURES & SERVICES</div>
            <div className="atlas-lane-label" style={{ left: 735 }}>IMPLEMENTATION</div>
            <svg className="atlas-wires" viewBox="0 0 1040 570" aria-hidden="true">
              {connections.map((node) => {
                const parent = nodes.find((item) => item.id === node.parent)!
                const x1 = parent.x + 235
                const y1 = parent.y + 37
                const x2 = node.x
                const y2 = node.y + 37
                return <path key={node.id} d={`M ${x1} ${y1} C ${x1 + 75} ${y1}, ${x2 - 75} ${y2}, ${x2} ${y2}`} className={selectedId === node.id || selectedId === parent.id ? 'atlas-wire active' : 'atlas-wire'} />
              })}
            </svg>
            {visibleNodes.map((node) => (
              <button
                type="button"
                key={node.id}
                className={`atlas-node atlas-node-${node.kind}${selectedId === node.id ? ' selected' : ''}`}
                style={{ left: node.x, top: node.y, borderLeftColor: colors[node.kind] }}
                onClick={() => { setSelectedId(node.id); setExpanded(true) }}
                aria-pressed={selectedId === node.id}
              >
                <span className="atlas-node-type">{node.kind}</span>
                <strong>{node.title}</strong>
                <small>{node.subtitle}</small>
                {node.children && <span className="atlas-node-count">{node.children.length} connected areas</span>}
              </button>
            ))}
            {visibleNodes.length === 0 && <div className="atlas-no-results">No matching nodes found.</div>}
          </div>
        </div>

        <div className="atlas-legend">
          {(['module', 'file', 'service', 'test'] as const).map((kind) => <span key={kind}><i style={{ background: colors[kind] }} />{kind}</span>)}
          <span className="atlas-legend-line"><i /> relationship</span>
        </div>
      </div>

      <aside className="atlas-inspector">
        <div className="atlas-inspector-top">
          <div><span>INSPECTOR</span><h3>{selected.title}</h3></div>
          <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>{expanded ? 'Hide details' : 'Show details'}</button>
        </div>
        {expanded && <>
          <p>{selected.description}</p>
          <div className="atlas-inspector-meta"><span>TYPE</span><strong>{selected.kind}</strong><span>LOCATION</span><strong>{selected.subtitle}</strong></div>
          {selected.parent && <div className="atlas-related"><span>CONNECTED TO</span><button type="button" onClick={() => setSelectedId(selected.parent!)}>{nodes.find((node) => node.id === selected.parent)?.title} ↗</button></div>}
          {selected.children && <div className="atlas-related"><span>CONTAINS / CONNECTS TO</span><div>{selected.children.map((id) => <button key={id} type="button" onClick={() => setSelectedId(id)}>{nodes.find((node) => node.id === id)?.title} ↗</button>)}</div></div>}
        </>}
      </aside>
      <p className="atlas-footnote">Blueprint-inspired canvas · Sample data only · No source code is scanned or uploaded in this preview.</p>
    </section>
  )
}
