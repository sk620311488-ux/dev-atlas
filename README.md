# DevAtlas

**Your entire development world, mapped.**

DevAtlas is a local-first developer workspace for organising projects and knowledge, with a Blueprint-inspired Code Atlas direction for visually exploring software architecture.

> **Current state:** M12 repository import and file indexing are in progress on a dedicated feature branch. Code Atlas can import selected folders/files and create a local metadata-only index for Dart/Flutter and Python projects. The node canvas remains sample data; symbol and dependency analysis are not implemented. GitHub Actions run [#251](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50091024861) passed all 53 tests, TypeScript checking, and the production build. DevAtlas is not yet released.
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
| Code Atlas (prototype) | Blueprint-style sample canvas plus local folder/multi-file import and a metadata-only Dart/Python file index; symbol and dependency analysis are not implemented |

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

No AI service, cloud backend, or graph runtime dependency is required. Code Atlas indexes Dart/Flutter and Python file paths and basic metadata locally; it does not read source contents, parse symbols, or create verified code-dependency edges yet.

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

GitHub Actions runs automated tests, TypeScript checking, and the production build. See the [latest M12 workflow run](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50091024861).

## Data and privacy

- Project, note, and milestone records are stored in the current browser's local storage.
- Data is not automatically synced between browsers or devices.
- The Code Atlas repository index stores file metadata only in this browser. It is not included in the workspace backup yet; re-import the project if that browser data is cleared.
- Version 2 workspace backups include projects, notes, and milestones. Older version 1 project-only backups remain importable and leave current notes and milestones unchanged.
- Clearing browser data can remove locally stored records. Export workspace backups regularly.
- If storage is unavailable or saved data is malformed at startup, the relevant module avoids automatic replacement writes and displays a warning.
- The Storage Health screen inspects all three collections without modifying them and recommends exporting readable data before restoring a backup.
- The stylesheet imports fonts from Google Fonts, so the interface may make a network request to load those fonts.

## Current limitations

- Manual browser, responsive-layout, keyboard, and screen-reader verification is still required.
- Atlas Graph is derived and read-only. Code Atlas has a real local file index for selected Dart/Python project files, but its node canvas still shows sample architecture nodes; symbol analysis and verified relationships are not implemented.
- Backup restore uses browser localStorage; rollback is best-effort if the browser rejects a storage write.
- Local data is not cloud-synced and is not shared between devices.
- Desktop packaging, SQLite persistence, cloud sync, accounts, collaboration, symbol/dependency analysis, and AI features are not implemented.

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
