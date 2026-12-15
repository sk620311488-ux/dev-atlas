import { useMemo, useState } from 'react'
import type { Project } from '../../types/project'

interface AtlasGraphProps {
  projects: Project[]
}

export function AtlasGraph({ projects }: AtlasGraphProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)

  const technologies = useMemo(() => {
    const unique = new Map<string, string>()
    projects.forEach((project) => {
      project.technologies.forEach((technology) => {
        const key = technology.trim().toLowerCase()
        if (key && !unique.has(key)) unique.set(key, technology.trim())
      })
    })
    return [...unique.entries()].map(([key, name]) => ({ key, name }))
  }, [projects])

  const projectNodes = projects.map((project, index) => ({
    project,
    y: 52 + index * 88,
  }))
  const technologyNodes = technologies.map((technology, index) => ({
    ...technology,
    y: 52 + index * 72,
  }))
  const canvasHeight = Math.max(320, projectNodes.length * 88 + 24, technologyNodes.length * 72 + 24)
  const selectedProject = projects.find((project) => project.id === selectedProjectId) ?? null

  if (projects.length === 0) {
    return (
      <div className="graph-empty">
        <div className="graph-empty-icon">◇</div>
        <h3>Your atlas is waiting</h3>
        <p>Create a project and add its technologies. DevAtlas will map the connections here.</p>
      </div>
    )
  }

  return (
    <section className="atlas-graph-view">
      <div className="graph-toolbar">
        <div>
          <h2>Project connections</h2>
          <p>Projects are connected to the technologies listed in their details.</p>
        </div>
        <button className="secondary-button" onClick={() => setSelectedProjectId(null)}>
          Clear selection
        </button>
      </div>

      <div className="graph-legend">
        <span><i className="graph-legend-project" /> Projects <strong>{projects.length}</strong></span>
        <span><i className="graph-legend-tech" /> Technologies <strong>{technologies.length}</strong></span>
        {selectedProject && <span className="graph-selection">Showing links for {selectedProject.name}</span>}
      </div>

      <div className="graph-scroll">
        <div className="graph-canvas" style={{ height: canvasHeight }}>
          <div className="graph-column-title projects-column-title">PROJECTS</div>
          <div className="graph-column-title technologies-column-title">TECHNOLOGIES</div>
          <svg className="graph-lines" viewBox={`0 0 900 ${canvasHeight}`} aria-hidden="true">
            {projectNodes.flatMap(({ project, y }) =>
              technologyNodes
                .filter(({ key }) => project.technologies.some((item) => item.trim().toLowerCase() === key))
                .map(({ key, y: techY }) => {
                  const active = !selectedProjectId || project.id === selectedProjectId
                  return (
                    <line
                      key={project.id + '-' + key}
                      x1="270"
                      y1={y}
                      x2="590"
                      y2={techY}
                      className={active ? 'graph-line active' : 'graph-line dimmed'}
                    />
                  )
                }),
            )}
          </svg>

          {projectNodes.map(({ project, y }) => {
            const selected = selectedProjectId === project.id
            const dimmed = Boolean(selectedProjectId && !selected)
            return (
              <button
                key={project.id}
                className={`graph-node graph-project-node${selected ? ' selected' : ''}${dimmed ? ' dimmed' : ''}`}
                style={{ top: y - 25 }}
                onClick={() => setSelectedProjectId(selected ? null : project.id)}
                aria-pressed={selected}
              >
                <span className="graph-node-icon">▦</span>
                <span className="graph-node-copy"><strong>{project.name}</strong><small>{project.technologies.length} technologies</small></span>
                <span className="graph-node-arrow">→</span>
              </button>
            )
          })}

          {technologyNodes.map(({ key, name, y }) => {
            const connected = !selectedProject || selectedProject.technologies.some((item) => item.trim().toLowerCase() === key)
            return (
              <div
                key={key}
                className={`graph-node graph-tech-node${connected ? '' : ' dimmed'}`}
                style={{ top: y - 21 }}
              >
                <span className="graph-tech-dot" />
                <strong>{name}</strong>
                <small>{projects.filter((project) => project.technologies.some((item) => item.trim().toLowerCase() === key)).length} projects</small>
              </div>
            )
          })}
        </div>
      </div>
      <p className="graph-hint">Tip: select a project node to highlight its technology connections.</p>
    </section>
  )
}
