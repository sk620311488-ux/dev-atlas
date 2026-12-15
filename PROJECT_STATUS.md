# DevAtlas — Project Status

This file is the persistent handover note for contributors and future development sessions.

**Last updated:** 2026-12-15  
**Current phase:** 06 — Technology Tracker  
**Current release:** Not released

## Current state

- [x] Private GitHub repository and product foundation documentation.
- [x] React + TypeScript + Vite web application shell.
- [x] Project dashboard with create, edit, delete, and search.
- [x] Browser local-storage persistence.
- [x] Reusable project card and create/edit form components.
- [x] JSON project backup export.
- [x] JSON backup import with confirmation and validation.
- [x] Backup schema versioning and duplicate-ID checks.
- [x] Unit tests for backup/restore validation.
- [x] GitHub Actions tests and production build passing.
- [ ] Manual browser testing of export/import and Project Hub.
- [x] Atlas Graph first version: automatic project-to-technology map with selectable project highlighting.
- [x] Local storage save operation reports success or failure.
- [x] Header displays a warning when workspace persistence fails.
- [x] Unit tests cover saving, loading, invalid data, empty workspaces, and storage failures.
- [ ] Confirm the new local-storage tests and production build in GitHub Actions.
- [x] Knowledge Library navigation and project-linked note editor.
- [x] Create, edit, delete, and search notes by title/content.
- [x] Persist notes separately in browser local storage with write-failure feedback.
- [x] Add six Knowledge Library storage unit tests.
- [x] Knowledge Library tests and production build passed in GitHub Actions.\n- [x] Technology Tracker derived from existing project technology records.\n- [x] Search technologies, categories, and associated projects.\n- [x] Add unit tests for grouping, duplicate handling, empty data, and sorting.\n- [ ] Confirm Technology Tracker tests and production build in GitHub Actions.\n- [ ] Manually test Technology Tracker in a browser.

## Project Hub and backup module

Implemented in source:
- Project cards live in `src/features/projects/ProjectCard.tsx`.
- Create/edit form lives in `src/features/projects/ProjectFormModal.tsx`.
- Backup controls live in `src/features/projects/ProjectBackupControls.tsx`.
- Backup format and validation live in `src/lib/projectBackup.mjs`.
- TypeScript declarations live in `src/lib/projectBackup.d.mts`.
- Unit tests live in `tests/projectBackup.test.mjs`.
- The app preserves an intentionally empty workspace rather than recreating starter demo projects after an empty restore.

Backup behaviour:
- Export downloads a JSON file named with the current date.
- Import accepts JSON files up to 5 MB.
- Restore checks app identity, schema version, date, project fields, status values, and duplicate IDs.
- Restore asks for confirmation and replaces the current browser workspace.
- The backup file contains project data only; it does not sync or upload anything.

## Verification

GitHub Actions completed successfully for both the push and pull-request workflow runs on the backup-module commit:
- Dependency installation passed.
- Node unit tests passed.
- TypeScript check passed.
- Vite production build passed.

Manual browser testing is still outstanding. CI does not verify that a person can use the export/import buttons correctly in a real browser.

## Known limitations

- Project data remains in browser local storage unless the user exports a backup.
- Backups are manual files; there is no automatic cloud sync.
- Import replaces the current workspace after confirmation; it does not merge projects.

## Atlas Graph

- The graph derives its nodes from the current project list and each project's technologies.
- Projects and unique technologies are shown as separate node groups with connecting lines.
- Selecting a project highlights its technology connections; clearing selection restores the full map.
- The graph is a visual view of existing project data; it does not yet support manually creating arbitrary relationships.

## Reliable Local Storage

- `saveProjects()` now returns `true` only when the browser accepts the write; failures return `false`.
- The workspace header changes to a warning when persistence fails, instead of claiming that changes were saved.
- `tests/projectStorage.test.mjs` covers successful writes, valid reads, malformed JSON, invalid records, empty saved workspaces, and unavailable storage.
- The app remains usable for the current session if storage fails, but changes may be lost after a reload. Export a backup when storage is working.

## Next steps

1. Confirm GitHub Actions for this milestone.
2. Manually test Project Hub, backup/restore, Atlas Graph, and the storage warning in a browser.
3. Consider graph editing only after the read-only map is verified.

## Important project rules

1. Do not add features outside the MVP without a clear user need.
2. No AI, paid API, account system, or cloud backend in the MVP.
3. Keep modules small and easy to understand.
4. Do not mark a feature complete until it has been run and checked.
5. Update this file after each milestone.

## Handover

Read `README.md`, this file, `docs/PRODUCT_SCOPE.md`, `docs/ROADMAP.md`, and `docs/architecture/DECISIONS.md`. Then inspect the current branch and actual source tree. Docs describe intent; code and test results determine implementation status.
