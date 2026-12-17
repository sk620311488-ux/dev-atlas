# DevAtlas

**Your entire development world, mapped.**

DevAtlas is a local-first developer workspace for organising projects and knowledge, with a Blueprint-inspired Code Atlas direction for visually exploring software architecture.

> **Current state:** M11 Code Atlas canvas foundation is in progress on a dedicated feature branch. GitHub Actions run [#219](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50065230777) passed the automated test, TypeScript check, and production build steps. Manual browser and accessibility verification is still pending. DevAtlas is not yet released.
> **Repository:** Public GitHub repository. Feature work is developed on dedicated branches; review pull requests before merging.

## What is implemented

| Module | Current capabilities |
|---|---|
| Project Hub | Create, edit, delete, search, and view projects |
| Workspace backup | Export and restore projects, Knowledge Library notes, and Timeline milestones in one versioned JSON file |
| Atlas Graph | Visualise project-to-technology links and highlight selected connections |
| Knowledge Library | Create, edit, delete, and search project-linked technical notes |
| Technology Tracker | Derive a searchable, categorised technology inventory |
| Timeline | Create, edit, delete, search, and view dated project milestones chronologically |
| Storage Health | Read-only diagnostics for project, note, and milestone storage, with backup-first recovery guidance |
| Mobile navigation | Open all workspace destinations from an accessible menu on small screens |
| Code Atlas (prototype) | Explore a sample Blueprint-style node canvas with search, zoom, selection, and an inspector; repository scanning is not implemented yet |

Atlas Graph is a read-only relationship view generated from project technology lists; it is not a free-form architecture editor. Code Atlas is a separate Blueprint-inspired prototype. Its current graph is demonstration data, not a repository scan.

## Technology stack

| Area | Implementation |
|---|---|
| UI | React 19 |
| Language | TypeScript |
| Build tool | Vite |
| Styling | Handwritten CSS |
| Persistence | Browser `localStorage` |
| Graph rendering | React-rendered SVG |
| Automated tests | Node.js built-in test runner |
| CI | GitHub Actions |

No AI service, cloud backend, or graph runtime dependency is required. Code Atlas currently uses clearly labelled sample data; repository import and static code analysis are planned next.

## Run locally

Requirements: Node.js 22 (or a compatible current release) and npm.

```bash
npm install
npm run dev
```

Vite prints the local development URL. Open it in a browser.

## Checks

```bash
npm test
npm run typecheck
npm run build
```

GitHub Actions runs automated tests, TypeScript checking, and the production build. See the [latest M10 workflow run](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50065230777).

## Data and privacy

- Project, note, and milestone records are stored in the current browser's local storage.
- Data is not automatically synced between browsers or devices.
- Version 2 workspace backups include projects, notes, and milestones. Older version 1 project-only backups remain importable and leave current notes and milestones unchanged.
- Clearing browser data can remove locally stored records. Export workspace backups regularly.
- If storage is unavailable or saved data is malformed at startup, the relevant module avoids automatic replacement writes and displays a warning.
- The Storage Health screen inspects all three collections without modifying them and recommends exporting readable data before restoring a backup.
- The stylesheet imports fonts from Google Fonts, so the interface may make a network request to load those fonts.

## Current limitations

- Manual browser, responsive-layout, keyboard, and screen-reader verification is still required.
- Atlas Graph is derived and read-only. Code Atlas currently shows sample architecture nodes; real repository indexing and verified relationships are not implemented.
- Backup restore uses browser localStorage; rollback is best-effort if the browser rejects a storage write.
- Local data is not cloud-synced and is not shared between devices.
- Desktop packaging, SQLite persistence, cloud sync, accounts, collaboration, repository analysis, and AI features are not implemented.

## Documentation

- [Product scope](docs/PRODUCT_SCOPE.md)
- [Roadmap](docs/ROADMAP.md)
- [Architecture decisions](docs/architecture/DECISIONS.md)
- [Contribution guide](CONTRIBUTING.md)
- [Project status](PROJECT_STATUS.md)
- [Development log](docs/DEVELOPMENT_LOG.md)

## Project principles

1. Build small, understandable modules.
2. Keep core features useful without AI or paid APIs.
3. Prefer local data ownership and transparent export.
4. Avoid dependencies unless they solve a real problem.
5. Do not call a feature fully verified until automated and relevant manual checks are complete.

## License

DevAtlas is licensed under the [MIT License](LICENSE).
