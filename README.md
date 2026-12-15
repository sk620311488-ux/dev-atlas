# DevAtlas

**Your entire development world, mapped.**

DevAtlas is a local-first workspace for organising development projects, exploring project-to-technology connections, keeping technical notes, and tracking the tools used across projects.

> **Current state:** Working web prototype; latest GitHub Actions checks passed. Manual browser verification is still pending. Not yet released.
> **Repository:** Private development repository. Work is maintained on `feat/web-app-shell`; `main` remains the foundation branch.

## What is implemented

| Module | Current capabilities |
|---|---|
| Project Hub | Create, edit, delete, search, and view projects |
| Project backup | Export project records to versioned JSON and restore after validation |
| Atlas Graph | Visualise project-to-technology links; select a project to highlight its connections |
| Knowledge Library | Create, edit, delete, and search project-linked technical notes |
| Technology Tracker | Derive a searchable, categorised technology inventory from project records |
| Local storage status | Show when project data cannot be saved in the browser |

The Atlas Graph is currently a read-only relationship view generated from each project's technology list. It is not yet a free-form architecture editor with custom nodes and edges. Timeline is planned, not implemented.

## Screens and features

- **Project Hub:** project cards, status, descriptions, technologies, create/edit forms, delete confirmation, and search.
- **Backup and restore:** JSON export; import validates the app name, schema version, dates, project fields, and duplicate IDs. Import is limited to 5 MB and asks before replacing the current project workspace.
- **Atlas Graph:** automatically maps projects to the technologies listed in their records.
- **Knowledge Library:** notes are stored separately from projects. If a linked project is deleted, its note remains and is labelled as unlinked.
- **Technology Tracker:** technology names are grouped case-insensitively and show the projects that use them.

## Technology stack

| Area | Current implementation |
|---|---|
| UI | React 19 |
| Language | TypeScript |
| Build tool | Vite |
| Styling | Handwritten CSS |
| Project and note persistence | Browser `localStorage` |
| Graph rendering | SVG rendered by React |
| Automated tests | Node.js built-in test runner |
| CI | GitHub Actions (tests, TypeScript check, production build) |

No additional runtime dependency is used for AI, graph rendering, or cloud services.

## Run locally

You need Node.js 22 or a compatible current Node.js release and npm.

```bash
npm install
npm run dev
```

Vite prints a local development URL in the terminal. Open that URL in a browser.

## Checks

Run these commands from the repository root:

```bash
npm test
npm run typecheck
npm run build
```

- `npm test` runs the automated unit tests.
- `npm run typecheck` checks TypeScript.
- `npm run build` runs TypeScript checking and creates the production bundle.

GitHub Actions runs the test suite and production build for pushes to `main` and `feat/**` branches and for pull requests targeting `main`.

## Data and privacy notes

- Project and note records are stored in the current browser's local storage.
- Data is not automatically synced between browsers or devices.
- Project JSON backup currently includes project records only; Knowledge Library notes are not included yet.
- Clearing browser data can remove locally stored records. Export project backups regularly.
- If browser storage cannot be read or saved project/note data is malformed at startup, DevAtlas avoids loading demo projects and avoids automatically writing over a potentially existing workspace. The affected module displays an unsaved warning.
- The current stylesheet imports fonts from Google Fonts, so the interface may make a network request to load those fonts.

## Current limitations

- Manual browser and responsive-layout testing is still required.
- Atlas Graph is derived and read-only; custom architecture nodes and relationships are not supported.
- Timeline, desktop packaging, SQLite persistence, cloud sync, accounts, collaboration, and AI features are not implemented.
- Project backup does not yet include Knowledge Library notes.

## Documentation

- [Product scope](docs/PRODUCT_SCOPE.md)
- [Roadmap](docs/ROADMAP.md)
- [Architecture decisions](docs/architecture/DECISIONS.md)
- [Contribution guide](CONTRIBUTING.md)
- [Project status and handover](PROJECT_STATUS.md)
- [Development log](docs/DEVELOPMENT_LOG.md)

## Project principles

1. Build small, understandable modules.
2. Keep core features useful without AI or paid APIs.
3. Prefer local data ownership and transparent export.
4. Avoid dependencies unless they solve a real problem.
5. Do not call a feature fully verified until automated checks and relevant manual checks are complete.

## License

No open-source license has been selected. The repository is currently private. Before making it public, the project owner must choose and add an explicit license if they want to grant others permission to reuse, modify, or distribute the code. Without a license, default copyright applies.
