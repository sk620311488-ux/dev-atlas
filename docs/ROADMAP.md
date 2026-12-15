# Development Roadmap

The roadmap is milestone-based, not deadline-based. A milestone is complete only when its acceptance criteria are met.

## M00 — Repository foundation

- [x] Product definition
- [x] MVP boundaries
- [x] Architecture decisions
- [x] Project status tracker
- [x] Contribution guide

## M01 — Web application shell

- [ ] Create React + TypeScript + Vite application.
- [ ] Add Tailwind CSS.
- [ ] Establish a small app layout and navigation.
- [ ] Add formatting, linting, and type-check scripts.
- [ ] Add a basic test setup.
- [ ] Document setup commands.
- [ ] Verify clean install and production build.

**Exit condition:** the app can be installed, started, tested, and built using documented commands.

## M02 — Project Hub

- [ ] Project list view and empty state.
- [ ] Create project form.
- [ ] Edit project details.
- [ ] Archive/delete with confirmation.
- [ ] Project detail view.
- [ ] Initial persistence.
- [ ] Unit tests for project operations.

**Exit condition:** users can manage projects and data persists across restarts.

## M03 — Atlas Graph

- [ ] Graph canvas.
- [ ] Add and edit nodes.
- [ ] Connect nodes.
- [ ] Label relationships.
- [ ] Save graph layout and data.
- [ ] Reopen saved graph.
- [ ] Validate graph data.
- [ ] Test graph persistence and key operations.

**Exit condition:** a user can create, save, close, and reopen a small architecture map.

## M04 — Knowledge Library

- [ ] Create and edit notes.
- [ ] Link notes to projects.
- [ ] Link notes to graph nodes.
- [ ] Search notes.
- [ ] Markdown support after basic notes work.

## M05 — Technology Tracker and Timeline

- [ ] Add technologies to a project.
- [ ] Categorise technologies.
- [ ] Add project milestones.
- [ ] Display chronological timeline.

## M06 — Desktop application

- [ ] Evaluate Tauri integration with the working web app.
- [ ] Add desktop packaging.
- [ ] Choose and implement SQLite persistence.
- [ ] Test local data storage and backup/export.
- [ ] Document desktop build process.

## M07 — Quality and first release

- [ ] End-to-end test for the main user journey.
- [ ] Accessibility and keyboard review.
- [ ] Performance review on modest hardware.
- [ ] User-facing documentation.
- [ ] Export/backup path.
- [ ] Release checklist and versioning.

## Later ideas — not commitments

- Git repository links/import.
- Project templates.
- API documentation workspace.
- Environment overview (never store secrets in plain text).
- Optional sync.
- Collaboration.

Do not start later ideas until the first release criteria are satisfied.
