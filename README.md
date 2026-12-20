# DevAtlas

**Your entire development world, mapped.**

DevAtlas is a local-first developer workspace for organising projects and knowledge, with a Blueprint-inspired Code Atlas direction for visually exploring software architecture.

> **Current state:** M15 adds a first implementation of a verified file-dependency index on a dedicated feature branch. It extracts explicit Dart/Python import directives, resolves them against selected local files, displays directional connections with source-line evidence, and keeps unresolved imports separate. Per-file import metadata is cached for incremental rescans. GitHub Actions run [#329](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50299934332) passed all 76 tests, TypeScript checking, and the production build; manual browser verification against real repositories is still required. The Blueprint canvas still contains sample nodes; the verified file-dependency explorer is a separate real-data panel. DevAtlas is not yet released.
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
| Code Atlas (prototype) | Blueprint-style sample canvas, local Dart/Python file index, and first-pass symbol list for classes/functions/methods, with incremental rescanning, full-rescan support, and an evidence-backed Dart/Python file-dependency explorer |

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

No AI service, cloud backend, parser dependency, or graph runtime dependency is required. After the user explicitly selects local files, Code Atlas reads supported source text in the browser to identify declaration candidates. It stores only symbol metadata, not source contents; extraction is heuristic rather than a complete compiler parser.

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

GitHub Actions runs automated tests, TypeScript checking, and the production build. See the [latest M13 workflow run](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50092427876).

## Data and privacy

- Project, note, and milestone records are stored in the current browser's local storage.
- Data is not automatically synced between browsers or devices.
- The Code Atlas file, symbol, incremental-scan, and dependency-import indexes store metadata only in this browser. They are not included in the workspace backup yet; re-import and re-index the project if that browser data is cleared.
- Symbol extraction reads explicitly selected Dart/Python source files locally (1 MiB per file, 20 MiB per scan, 10,000 symbols). Incremental detection compares path, language, file size, and last-modified time; a full rescan is available. Dependency edges are created only from explicit import/export/part directives that resolve to another selected file. Unresolved/external imports are kept separate. The resolver is a first-pass heuristic, not a complete Python/Dart compiler or package resolver. Source contents are not uploaded or persisted.
- Version 2 workspace backups include projects, notes, and milestones. Older version 1 project-only backups remain importable and leave current notes and milestones unchanged.
- Clearing browser data can remove locally stored records. Export workspace backups regularly.
- If storage is unavailable or saved data is malformed at startup, the relevant module avoids automatic replacement writes and displays a warning.
- The Storage Health screen inspects all three collections without modifying them and recommends exporting readable data before restoring a backup.
- The stylesheet imports fonts from Google Fonts, so the interface may make a network request to load those fonts.

## Current limitations

- Manual browser, responsive-layout, keyboard, and screen-reader verification is still required.
- Atlas Graph is derived and read-only. Code Atlas supports local folder/file indexing, first-pass Dart/Python symbol extraction, explicit verified import edges, public GitHub repository import, manifest-based external dependency inventory, and a hierarchical module-first graph. GitHub import is public-repository only in this first pass; private-repository OAuth is not included.
- Backup restore uses browser localStorage; rollback is best-effort if the browser rejects a storage write.
- Local data is not cloud-synced and is not shared between devices.
- Desktop packaging, SQLite persistence, cloud sync, accounts, collaboration, full canvas integration of dependency nodes, advanced package resolution, change-impact analysis, and AI features are not implemented. Symbol extraction is a first-pass line-based heuristic and may miss multiline or complex declarations.

## Windows desktop app

DevAtlas can also be packaged as a Windows desktop installer using Electron.

### Build locally

```bash
npm install
npm test
npm run build
npm run desktop:build
```

The Windows x64 NSIS installer is written to `release/`. To launch the built desktop app from the repository after building the web app, run `npm run desktop:start`.

### Download

When a Windows installer release is published, it will be available from the [GitHub Releases page](https://github.com/sk620311488-ux/dev-atlas/releases). The first installer is not available until the Windows release workflow has completed successfully.

Maintainers can start the Windows build from **Actions → Windows Desktop Release → Run workflow**. The workflow runs tests, type-checks and builds the app, packages the x64 installer, then attaches the `.exe` to the specified GitHub release tag.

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
