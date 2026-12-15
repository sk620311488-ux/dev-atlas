# DevAtlas — Project Status

This is the persistent handover note for future development sessions. Source code and actual check results take priority over plans.

**Last updated:** 2026-12-15  
**Current phase:** M06 — Reliability and verification  
**Current release:** Not released  
**Repository visibility:** Private  
**Active branch:** `feat/web-app-shell`  
**Pull request:** [Draft PR #1](https://github.com/sk620311488-ux/dev-atlas/pull/1)

## Product summary

DevAtlas is a local-first browser workspace for organising development projects, viewing project-to-technology connections, keeping technical notes, and tracking technologies. It is not an IDE, Git hosting service, cloud provider, or full task manager.

## Implemented modules

### Project Hub

- Dashboard with project cards and summary counts.
- Create, edit, delete, and search project records.
- Edit preserves the project ID and refreshes the update timestamp.
- Project records use browser localStorage.
- Starter examples are shown only when storage confirms that no workspace exists.

### Project backup and restore

- Versioned JSON export and validated import.
- Import limited to 5 MB and asks before replacing current project records.
- Validates app identity, schema version, export timestamp, project fields, statuses, and duplicate IDs.
- Restoring an intentionally empty workspace does not recreate starter projects.
- Backup currently contains project records only; Knowledge Library notes are not included.

### Atlas Graph

- Read-only SVG map derived from project and technology records.
- Draws project-to-technology connections.
- Selecting a project highlights its connections.
- Does not support arbitrary architecture nodes, custom edges, or saved graph layouts.

### Knowledge Library

- Create, edit, delete, and search technical notes.
- Notes can be linked to projects and are stored separately from project records.
- Notes remain if a linked project is deleted and are labelled as unlinked.
- Includes a local storage failure warning.

### Technology Tracker

- Derives a unique inventory from project technology lists.
- Groups names case-insensitively and lists the projects using each technology.
- Includes basic category labels, summary counts, and search.

### Storage reliability

- Project storage writes return success/failure.
- Startup distinguishes a confirmed new workspace from unavailable browser storage.
- If project storage cannot be read or saved project JSON is malformed, DevAtlas starts without demo records, does not automatically write a replacement workspace, and displays an unsaved warning. Startup reads the workspace once.
- Knowledge Library uses the same protection: unreadable or malformed note storage starts in a warning state and skips automatic writes rather than saving an empty list over unknown data.
- This prevents a storage access error from being mistaken for a brand-new installation and accidentally seeding demo data over a potentially existing workspace.

## Technology

- React 19
- TypeScript
- Vite
- Handwritten CSS
- Browser localStorage
- React-rendered SVG for Atlas Graph
- Node.js built-in test runner
- GitHub Actions for automated tests, TypeScript checking, and production build

No AI service, cloud backend, graph library, or additional runtime dependency is required.

## Verification status

| Check | Status |
|---|---|
| Earlier application CI | Passed: 22 tests, TypeScript check, Vite build |
| Project and note storage regression tests | Added; latest CI pending |
| Current full test count | 28 expected; latest CI pending |
| Latest TypeScript / production build | Previously passed; latest source change pending CI |
| Manual browser workflow testing | Not yet performed |
| Responsive and keyboard review | Not yet performed |
| Release / merge to main | Not done |

GitHub Actions run #122 passed on the previous code revision with 25 tests, TypeScript checking, and the Vite production build. Follow-up hardening now protects both project and note storage from unreadable or malformed startup data; the latest CI result is pending. Manual browser testing is still required before calling the prototype fully verified.

## Known limitations

- Project and note data are stored in browser localStorage, not synced between devices.
- Browser data can be cleared or storage can become unavailable.
- Project backups are manual and currently do not include Knowledge Library notes.
- Atlas Graph and Technology Tracker are derived views, not full editors.
- Timeline is planned but not implemented.
- The stylesheet imports Google Fonts, which may require a network request.
- Manual browser interaction, responsive layout, and keyboard accessibility still need review.

## Next steps

1. Confirm latest GitHub Actions run passes the new storage regression tests, TypeScript check, and production build.
2. Review any CI failures and fix them before adding features.
3. When a browser is available, test Project Hub, backup/restore, Knowledge Library, Atlas Graph, Technology Tracker, responsive layout, and keyboard interaction.
4. Consider a combined backup for projects and notes.
5. Only after verification, decide whether to implement Timeline.
6. Before making the repository public, choose and add an explicit open-source license if reuse and redistribution are intended; review repository contents for secrets and personal data.

## Project rules

1. Continue on `feat/web-app-shell`; do not push directly to `main`.
2. Keep modules small and understandable.
3. No AI dependency, paid API, account system, or cloud backend in the current prototype.
4. Avoid dependencies without a clear need.
5. Distinguish automated CI verification from manual browser verification.
6. Update this status and the development log after meaningful changes.

## Handover

Read `README.md`, this file, `docs/PRODUCT_SCOPE.md`, `docs/ROADMAP.md`, and `docs/architecture/DECISIONS.md`. Then inspect the current branch and source tree. Documentation describes intent; actual code and check results determine what is implemented and verified.
