# DevAtlas

**Your entire development world, mapped.**

DevAtlas is a local-first workspace for organising development projects, exploring project-to-technology connections, keeping technical notes, tracking technologies, and planning project milestones.

> **Current state:** Working web prototype; M08 application-code checks passed: 38 tests, TypeScript check, and production build. Manual browser verification is still pending. Not yet released.
> **Repository:** Public GitHub repository. Active feature development continues on dedicated branches; review the pull request before merging.

## What is implemented

| Module | Current capabilities |
|---|---|
| Project Hub | Create, edit, delete, search, and view projects |
| Workspace backup | Export and restore projects, Knowledge Library notes, and Timeline milestones in one versioned JSON file |
| Atlas Graph | Visualise project-to-technology links and highlight selected connections |
| Knowledge Library | Create, edit, delete, and search project-linked technical notes |
| Technology Tracker | Derive a searchable, categorised technology inventory |
| Timeline | Create, edit, delete, search, and view dated project milestones chronologically |
| Local storage status | Warn when project, note, or milestone data cannot be saved; read-only health diagnostics and recovery guidance |

Atlas Graph is a read-only relationship view generated from project technology lists; it is not a free-form architecture editor.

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

No AI service, cloud backend, or graph runtime dependency is required.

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

GitHub Actions runs the test suite and production build for pushes to `main` and `feat/**` branches and pull requests targeting `main`.

## Data and privacy

- Project, note, and milestone records are stored in the current browser's local storage.
- Data is not automatically synced between browsers or devices.
- Version 2 workspace backups include projects, notes, and milestones. Older version 1 project-only backups remain importable and leave current notes and milestones unchanged.
- Clearing browser data can remove locally stored records. Export project backups regularly.
- If storage is unavailable or saved data is malformed at startup, the relevant module avoids automatic replacement writes and displays a warning.
- The Storage Health screen inspects all three collections without modifying them and recommends exporting readable data before restoring a backup.
- The stylesheet imports fonts from Google Fonts, so the interface may make a network request to load those fonts.

## Current limitations

- Manual browser, responsive-layout, and keyboard testing is still required.
- Atlas Graph is derived and read-only; custom architecture nodes and relationships are not supported.
- Backup restore uses browser localStorage; rollback is best-effort if the browser rejects a storage write.
- Desktop packaging, SQLite persistence, cloud sync, accounts, collaboration, and AI features are not implemented.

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
