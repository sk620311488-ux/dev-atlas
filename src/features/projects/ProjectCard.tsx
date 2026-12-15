import type { Project } from '../../types/project'

interface ProjectCardProps {
  project: Project
  onEdit: () => void
  onDelete: () => void
}

export function ProjectCard({ project, onEdit, onDelete }: ProjectCardProps) {
  const initials = project.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')

  return (
    <article className="project-card">
      <div className="project-card-top">
        <div className="project-monogram">{initials || 'P'}</div>
        <div className="project-actions">
          <button className="icon-button" onClick={onEdit} aria-label={\`Edit \${project.name}\`} title="Edit project">✎</button>
          <button className="icon-button" onClick={onDelete} aria-label={\`Delete \${project.name}\`} title="Delete project">···</button>
        </div>
      </div>
      <div className="project-title-row">
        <h3>{project.name}</h3>
        <span className={\`project-status \${project.status.toLowerCase().replace(' ', '-')}\`}><i />{project.status}</span>
      </div>
      <p className="project-description">{project.description || 'No description added yet.'}</p>
      <div className="tech-list">
        {project.technologies.slice(0, 4).map((technology) => <span key={technology}>{technology}</span>)}
        {project.technologies.length > 4 && <span>+{project.technologies.length - 4}</span>}
      </div>
      <div className="project-card-footer">
        <span>UPDATED {new Date(project.updatedAt).toLocaleDateString()}</span>
        <span className="open-arrow">↗</span>
      </div>
    </article>
  )
}
