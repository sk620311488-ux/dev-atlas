# DevAtlas — Project Status

This file is the persistent handover note for contributors and future development sessions.

**Last updated:** 2026-12-15  
**Current phase:** 06 — Technology Tracker (verification in progress)  
**Current release:** Not released  
**Active branch:** `feat/web-app-shell`  
**Pull request:** [Draft PR #1](https://github.com/sk620311488-ux/dev-atlas/pull/1)

## Product summary

DevAtlas is a local-first visual workspace for developers to organise projects, map project-to-technology relationships, keep technical notes, and track development work. It is not an IDE, Git hosting service, cloud provider, or replacement for a full task manager.

## Implemented modules

### Project Hub
- Project dashboard with create, edit, delete, and search.
- Project cards and shared create/edit form.
- Project data stored in browser localStorage.
- Project updates preserve the project ID and refresh the update timestamp.

### Project backup and restore
- Versioned JSON export and validated import.
- Import limited to 5 MB and asks before replacing the current workspace.
- Checks app identity, schema version, timestamps, project fields, statuses, and duplicate IDs.
- Restoring an intentionally empty workspace does not recreate demo projects.
- Backup contains project records only; it is not cloud sync.

### Atlas Graph
- Derives project and technology nodes from Project Hub data.
- Draws project-to-technology connections.
- Selecting a project highlights its connections.
- Read-only map; arbitrary manual relationships are not supported.
- Manual browser testing remains outstanding.

### Reliable local storage
- Project storage writes return success/failure.
- The workspace header warns when a project save fails.
- Automated tests cover save/load, malformed and invalid data, empty workspaces, and storage errors.
- Browser localStorage is device/browser-specific and can be cleared by the user or browser.

### Knowledge Library
- Create, edit, delete, and search technical notes.
- Notes can be linked to a project and are stored separately from project records.
- Notes remain if their linked project is deleted; the UI labels them as unlinked.
- Storage failure warning and six automated storage tests are implemented.
- Manual browser testing remains outstanding.

### Technology Tracker
- Derives a unique technology inventory from each project's technology list; it does not maintain a duplicate database.
- Groups technology names case-insensitively and lists the projects that use each one.
- Includes basic category labels, summary counts, and search.
- Four unit tests cover grouping, duplicates, empty input, and sorting.
- Latest CI run found a TypeScript module-resolution error; the import extension fix is being applied and must be re-verified.

## Verification status

| Check | Current status |
|---|---|
| Earlier Project Hub / backup CI | Passed on earlier commits |
| Knowledge Library automated tests | Passed in the latest observed run |
| Technology inventory unit tests | Passed in the latest observed run |
| Full Node test suite | 22 passed, 0 failed in latest observed run |
| TypeScript production build | Failed on Technology Tracker import resolution; fix committed, rerun pending |
| Vite production bundle | Not reached in the failing run because TypeScript stopped the build |
| Manual browser testing | Pending for all modules |
| Release / merge to main | Not done |

Do not mark the current branch verified until GitHub Actions passes after the latest fix. A successful test command alone does not establish that the TypeScript check or production build passes.

## Known limitations and risks

- Project and note data are stored in browser localStorage, not synced between devices.
- Project backups are manual and currently do not include Knowledge Library notes.
- Browser storage can fail or be cleared; users should export project backups.
- Knowledge notes remain after their project is deleted and are labelled unlinked.
- Atlas Graph and Technology Tracker are derived views, not editors of graph relationships or technology metadata.
- Manual browser interaction and responsive-layout checks have not yet been completed.

## Next steps

1. Confirm the Technology Tracker import fix with the complete GitHub Actions workflow: tests, TypeScript, and Vite build.
2. Inspect and fix any further errors found by CI.
3. Review navigation, page headings, shared workspace summary, and backup controls across each screen.
4. Manually test create/edit/delete/search, backup/restore, note persistence, graph selection, and Technology Tracker in a browser.
5. Only after verification, consider the next MVP module (Timeline).

## Important project rules

1. Keep work on `feat/web-app-shell`; do not push directly to `main`.
2. Keep modules small and easy to understand.
3. No AI dependency, paid API, account system, or cloud backend in the MVP.
4. Do not add dependencies without a clear need.
5. Do not mark a feature complete until code, automated checks, and relevant manual checks have been verified.
6. Update this file after each meaningful milestone or verification change.

## Handover

Read `README.md`, this file, `docs/PRODUCT_SCOPE.md`, `docs/ROADMAP.md`, and `docs/architecture/DECISIONS.md`. Then inspect the current branch and actual source tree. Documentation describes intent; source code and test results determine what is implemented and verified.
