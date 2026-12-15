import { useMemo, useState } from 'react'
import type { Project } from '../../types/project'
import { buildTechnologyInventory } from '../../lib/technologyInventory.mjs'

interface TechnologyTrackerProps {
  projects: Project[]
}

export function TechnologyTracker({ projects }: TechnologyTrackerProps) {
  const [search, setSearch] = useState('')
  const inventory = useMemo(() => buildTechnologyInventory(projects), [projects])
  const filtered = inventory.filter((technology) =>
    `${technology.name} ${technology.category} ${technology.projects.map((project) => project.name).join(' ')}`
      .toLowerCase().includes(search.trim().toLowerCase()),
  )

  return (
    <section className="technology-section">
      <div className="technology-heading">
        <div><h2>Technology Tracker</h2><p>See which tools and frameworks power your projects.</p></div>
        <span className="technology-count">{inventory.length} TECHNOLOGIES</span>
      </div>
      <div className="technology-summary">
        <article className="stat-card"><div className="stat-top"><span>Unique technologies</span><span className="stat-symbol purple">⌘</span></div><strong>{inventory.length.toString().padStart(2, '0')}</strong><small>Across all projects</small></article>
        <article className="stat-card"><div className="stat-top"><span>Projects tracked</span><span className="stat-symbol green">▦</span></div><strong>{projects.length.toString().padStart(2, '0')}</strong><small>Using the Project Hub</small></article>
        <article className="stat-card"><div className="stat-top"><span>Categories</span><span className="stat-symbol">◇</span></div><strong>{new Set(inventory.map((item) => item.category)).size.toString().padStart(2, '0')}</strong><small>Technology groups</small></article>
      </div>
      <label className="technology-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search technologies, categories, or projects..." aria-label="Search technologies" /></label>
      {filtered.length === 0 ? (
        <div className="empty-state technology-empty"><div className="empty-icon">⌘</div><h3>{inventory.length === 0 ? 'No technologies yet' : 'No matching technologies'}</h3><p>{inventory.length === 0 ? 'Add technology names to a project in the Project Hub. They will appear here automatically.' : 'Try another search term.'}</p></div>
      ) : (
        <div className="technology-grid">
          {filtered.map((technology) => (
            <article className="technology-card" key={technology.key}>
              <div className="technology-card-top"><span className="technology-symbol">⌘</span><span className="technology-category">{technology.category}</span></div>
              <h3>{technology.name}</h3>
              <div className="technology-project-count">{technology.projects.length} {technology.projects.length === 1 ? 'PROJECT' : 'PROJECTS'}</div>
              <div className="technology-project-list">{technology.projects.map((project) => <span key={project.id}>{project.name}</span>)}</div>
            </article>
          ))}
        </div>
      )}
      <p className="technology-hint">This tracker is generated from project records. Edit a project's technology list to update this view.</p>
    </section>
  )
}
