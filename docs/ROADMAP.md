# Development Roadmap

The roadmap records implementation status, not promises or deadlines. A feature is not fully verified until automated checks and relevant manual checks are complete.

## M00 — Repository foundation

- [x] Product definition and scope
- [x] Architecture decisions
- [x] Contribution guide
- [x] Project status and handover notes

## M01 — Web application shell and Project Hub

- [x] React + TypeScript + Vite application
- [x] Responsive dashboard layout and navigation
- [x] Project cards and summary counts
- [x] Create, edit, delete, and search projects
- [x] Browser localStorage persistence
- [x] Starter workspace examples
- [x] Automated storage tests
- [ ] Manual browser and responsive verification

## M02 — Project backup and restore

- [x] Versioned JSON backup format
- [x] Export project records
- [x] Validate imported backup data
- [x] File size limit and replace confirmation
- [x] Empty workspace restore behaviour
- [x] Automated backup tests
- [ ] Include Knowledge Library notes in a future combined backup

## M03 — Atlas Graph first version

- [x] Derive project and technology nodes from project records
- [x] Draw project-to-technology connections with SVG
- [x] Select a project and highlight its links
- [x] Empty state and clear-selection control
- [ ] Manual interaction and responsive verification
- [ ] Future decision: whether custom architecture nodes/edges are needed

## M04 — Knowledge Library

- [x] Create and edit notes
- [x] Delete notes with confirmation
- [x] Link notes to projects
- [x] Search note titles and content
- [x] Preserve notes when a project is deleted
- [x] Separate local storage and storage warning
- [x] Automated storage tests
- [ ] Manual browser verification
- [ ] Include notes in combined backup

## M05 — Technology Tracker

- [x] Derive technology inventory from projects
- [x] Group technology names case-insensitively
- [x] Categorise common technologies
- [x] Search technologies, categories, and project names
- [x] Automated inventory tests
- [ ] Manual browser verification

## M06 — Reliability and verification

- [x] Report project storage write failures
- [x] Distinguish unavailable storage from a confirmed new workspace
- [x] Avoid demo seeding and automatic writes when project storage cannot be read or parsed
- [x] Apply the same startup protection to Knowledge Library notes
- [x] Add regression tests for unavailable storage
- [x] Verify latest GitHub Actions run after project and note storage hardening (28 tests, TypeScript check, and Vite production build passed)
- [ ] Browser workflow testing (pending access to a browser/laptop)
- [ ] Responsive and keyboard/accessibility review
- [ ] Review backup/restore recovery path

## M07 — Timeline (not started)

- [ ] Define milestone data model and acceptance criteria
- [ ] Add milestone creation and editing
- [ ] Show milestones chronologically
- [ ] Add automated tests

## Later evaluation — not commitments

- Desktop packaging with Tauri.
- SQLite persistence for desktop.
- Combined backup for projects and notes.
- Optional sync or collaboration.
- Git repository links and imports.

Do not start later modules simply to increase feature count. First complete verification of the current web prototype.
