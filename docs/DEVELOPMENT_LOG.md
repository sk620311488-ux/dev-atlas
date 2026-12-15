# Development Log

A short record of meaningful project changes. Keep this factual; do not mark planned work as completed.

## 2026-12-15 — Repository foundation

- Confirmed private repository `sk620311488-ux/dev-atlas`.
- Confirmed default branch is `main`.
- Documented product scope, phased roadmap, architecture decisions, contribution workflow, and project status.

## 2026-12-15 — Project Hub

- Extracted project cards and the shared create/edit form into feature components.
- Added project editing while preserving IDs and refreshing update timestamps.
- Corrected an unavailable React DOM type package version.
- GitHub Actions confirmed dependency installation, TypeScript checking, and Vite production build on an earlier Project Hub commit.

## 2026-12-15 — Project backup and restore

- Added versioned JSON backup creation and strict restore validation.
- Added export and import controls to the workspace header.
- Added a 5 MB import file limit and confirmation before replacing workspace data.
- Fixed empty-workspace initialisation so restoring an empty project list does not repopulate demo projects.
- Added Node built-in tests for round-trip restore, malformed JSON, unsupported versions, invalid records, duplicate IDs, and empty workspaces.
- Updated GitHub Actions to run `npm test` before the TypeScript check and production build.
- Push and pull-request CI runs passed: dependency install, unit tests, type-check, and production build.
- Manual browser testing is still required.


## 2026-12-15 — Atlas Graph first version

- Added a visual map that connects each project to the technologies listed in its project record.
- Added project selection to highlight the selected project's technology connections.
- Reused existing project data; no new backend, AI service, or dependency was introduced.
- Manual browser verification is still pending.


## 2026-12-15 — Reliable Local Storage

- Changed `saveProjects()` to return a success/failure result instead of silently swallowing storage write errors.
- Added a visible header warning when browser storage cannot save the workspace.
- Added six unit tests for successful persistence, loading, malformed JSON, invalid records, empty saved workspaces, and storage failures.
- GitHub Actions verification is pending for this milestone.


## 2026-12-15 — Knowledge Library (M05)

- Added a KnowledgeNote data model with project association and timestamps.
- Added a separate versioned localStorage key (dev-atlas.knowledge.v1) for notes.
- Built the Knowledge Library screen with create, edit, delete, and title/content search.
- Notes are linked to existing projects; if a project is removed, its note remains and is labelled as unlinked rather than being silently deleted.
- Added six unit tests for note persistence, validation, malformed data, storage errors, and note creation.
- Added a visible warning when notes cannot be saved.
- Initial CI run: all 22 Node tests passed, but the TypeScript build failed because the component import omitted the explicit `.mjs` extension required to resolve the paired `.d.mts` declaration. The import was corrected; a fresh complete CI run is required.\n- Manual browser testing is pending.


## 2026-12-15 — Technology Tracker (M06)

- Added a derived technology inventory based on project technology lists; no second technology database is maintained.
- Grouped technologies case-insensitively and listed the projects that use each technology.
- Added simple category labels, search, and workspace summary counts.
- Added four unit tests for grouping, duplicate handling, empty data, and alphabetical sorting.
- No new runtime dependencies were introduced.
- GitHub Actions verification and manual browser testing are pending.


## 2026-12-15 — Post-M06 debugging review

- Fixed the Technology Tracker import to explicitly reference the `.mjs` module paired with its `.d.mts` declaration.
- Corrected the project dashboard technology count to be case-insensitive and ignore blank entries, matching the Technology Tracker's inventory rules.
- Added specific subtitles for the Atlas Graph and Technology Tracker screens.
- Adjusted Knowledge Library so previously saved notes remain visible even when the workspace has no projects; adding or re-linking a note still requires selecting a current project.
- Follow-up GitHub Actions verification passed on the latest application-code commit; 22 tests, TypeScript, and Vite build succeeded.


## 2026-12-15 — M06 verification

- Fixed the TypeScript module-resolution issue in Technology Tracker by importing the JavaScript module with its explicit `.mjs` extension.
- GitHub Actions for the current branch-head commit `9f1c3e3b953108e3af5b9f88494387f005b20d2d` completed the unit-test and type-check/production-build steps successfully.
- The full Node test suite reported 22 passed and 0 failed.
- TypeScript checking and Vite production build passed.
- Manual browser testing remains outstanding; the project is not yet released or merged to `main`.
