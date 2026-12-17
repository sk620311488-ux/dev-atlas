# Development Log

A factual record of meaningful project changes. Planned work is not recorded as completed.

## 2026-12-15 — Repository foundation

- Confirmed the private repository `sk620311488-ux/dev-atlas` and default branch `main`.
- Added product scope, roadmap, architecture decisions, contribution guide, and project status.
- Development work is kept on `feat/web-app-shell`; the foundation branch is not used for direct feature work.

## 2026-12-15 — Web application shell and Project Hub

- Added the React, TypeScript, and Vite web application.
- Added responsive dashboard layout, navigation, project cards, summary counts, and starter examples.
- Added project create, edit, delete, and search flows.
- Added browser localStorage persistence.
- Project editing preserves identity and refreshes the update timestamp.
- Automated checks passed on an earlier Project Hub commit.

## 2026-12-15 — Project backup and restore

- Added versioned JSON backup creation and validated restore.
- Added export and import controls, a 5 MB import limit, and confirmation before replacing project data.
- Validates app identity, schema version, export date, project records, statuses, and duplicate IDs.
- Fixed empty-workspace restore so an intentionally empty project list does not recreate starter examples.
- Added Node built-in tests for round-trip restore, malformed JSON, unsupported versions, invalid records, duplicate IDs, and empty workspaces.
- Updated GitHub Actions to run unit tests, TypeScript checking, and the Vite production build.

## 2026-12-15 — Atlas Graph first version

- Added an SVG map connecting projects to the technologies listed in their project records.
- Added project selection to highlight that project's technology connections.
- Kept the graph read-only and introduced no graph runtime dependency.
- Manual browser verification remains pending.

## 2026-12-15 — Reliable project storage

- Changed project writes to return an explicit success/failure result.
- Added a visible header warning when project data cannot be saved.
- Added automated tests for saving, loading, malformed JSON, invalid records, empty workspaces, and storage errors.

## 2026-12-15 — Knowledge Library

- Added the KnowledgeNote model and a separate versioned localStorage key.
- Added create, edit, delete, and title/content search.
- Linked notes to projects and preserved notes when a linked project is deleted; these notes are labelled as unlinked.
- Added storage failure feedback and six automated tests.
- Notes are not yet included in project JSON backups.

## 2026-12-15 — Technology Tracker

- Added a derived technology inventory based on project technology lists.
- Grouped technology names case-insensitively and listed the projects using each technology.
- Added basic category labels, summary counts, and search.
- Added four automated tests.
- Fixed TypeScript module resolution by explicitly importing the `.mjs` module paired with its `.d.mts` declaration.
- Corrected dashboard technology counts to ignore blank values and group case-insensitively.
- Added specific page subtitles for Atlas Graph and Technology Tracker.

## 2026-12-15 — Previous automated verification

- GitHub Actions completed successfully on application commit `9f1c3e3b953108e3af5b9f88494387f005b20d2d`.
- That run reported 22 passing Node tests and passed TypeScript checking and the Vite production build.
- A later documentation-only branch-head workflow also completed successfully.

## 2026-12-15 — Storage startup regression fix

- Found a data-safety edge case: `hasStoredWorkspace()` returned `false` when browser storage threw an error.
- The app could interpret that error as a new installation, seed demo projects, and attempt to save them.
- Changed the storage check to a three-state result: `true` (workspace exists), `false` (confirmed no workspace), and `null` (storage cannot be read).
- Added `loadInitialWorkspace()` so starter projects are used only for a confirmed new installation.
- When storage is unavailable at startup, the app now starts with an empty in-memory workspace, skips automatic project persistence, and displays the unsaved warning rather than overwriting a potentially existing workspace.
- Added regression tests for unknown storage state, confirmed empty workspace, confirmed new install, and unavailable storage startup.
- Latest CI verification for this fix is pending; do not record it as passed until GitHub Actions confirms the result.

## 2026-12-15 — Documentation alignment

- Rewrote the README to describe the actual implemented prototype, setup commands, current stack, data behaviour, and known limitations.
- Updated Product Scope to distinguish shipped features from planned work.
- Rebuilt the Roadmap around the modules that exist in the source tree and made manual verification explicit.
- Updated Architecture Decisions to record actual choices: localStorage, handwritten CSS, and React/SVG graph rendering.
- Updated the contribution guide with accurate setup and test commands.
- Updated the project status and handover notes to reflect the storage fix and pending CI.


## 2026-12-15 — M06 CI verification

- Latest branch-head GitHub Actions run #122 completed successfully on commit `6884964b882787f431c7ad6da187c9e94f20303b`.
- All 25 Node tests passed; 0 failed.
- TypeScript checking passed.
- Vite production build passed.
- GitHub emitted a non-blocking warning that the current checkout/setup-node action versions use a deprecated Node.js 20 runtime and are being run on Node.js 24. This did not fail the build.
- Manual browser interaction, responsive layout, and keyboard checks remain pending.


## 2026-12-15 — Startup read hardening

- Tightened startup loading to read the localStorage entry once rather than performing a separate existence check followed by a second read.
- Malformed saved JSON is now treated as an unsafe/unknown startup state, not as a new installation.
- In either case, the app starts without demo data and skips automatic persistence, protecting potentially recoverable user data from accidental replacement.
- Added a regression test for malformed stored workspace JSON.
- This raises the expected automated test count to 26; the latest GitHub Actions run is pending.


## 2026-12-15 — Knowledge Library storage protection

- Found the same startup risk in Knowledge Library: a failed or malformed note read could look like an empty note list, after which the mount effect could write an empty list.
- Added `loadInitialKnowledgeNotes()`, which reads the notes once and distinguishes a genuinely empty library from unavailable or malformed storage.
- Knowledge Library now skips automatic writes when startup storage is unknown and shows its existing unsaved warning.
- Added regression tests for inaccessible note storage and malformed note JSON.
- Expected full test count is now 28; latest GitHub Actions verification is pending.


## 2026-12-15 — Project and note storage CI verification

- GitHub Actions run #141 completed successfully on application-code commit `de204f68b9a47eedb4f770103e7c2b563a9869ae`.
- All 28 Node tests passed; 0 failed.
- TypeScript checking passed.
- Vite production build passed.
- The passing run includes the new project and Knowledge Library startup protections for unavailable or malformed browser storage.
- GitHub reported non-blocking Node.js runtime deprecation warnings for `actions/checkout@v4` and `actions/setup-node@v4`; the job still succeeded.
- Manual browser, responsive-layout, and keyboard checks remain pending.


## 2026-12-16 — M07 Timeline first implementation

- Added a milestone model with project association, title, optional description, target date, and timestamps.
- Added a dedicated localStorage store with safe startup handling for empty, malformed, and inaccessible data.
- Added a Timeline screen with create, edit, delete, search, chronological ordering, and past/today/upcoming date labels.
- Preserved milestones when a linked project is deleted; the timeline labels those records as unlinked.
- Added automated storage tests, including validation of impossible calendar dates.
- Added responsive Timeline styling without introducing runtime dependencies.
- Updated README, product scope, roadmap, and project status to reflect the implementation and public repository visibility.
- GitHub Actions run #176 passed on branch head `ce85eed6e8153bfc9810b18c136a9c4d7a47daaa`: 34 tests passed, 0 failed; TypeScript checking and the Vite production build passed.
- Manual browser verification remains pending.


## 2026-12-16 — M08 Combined Workspace Backup

- Replaced project-only version 1 export with version 2 workspace backup containing projects, Knowledge Library notes, and Timeline milestones.
- Added validation for each collection, record fields, timestamps, collection size, and duplicate IDs before import.
- Kept compatibility with legacy version 1 project-only backups. Importing a version 1 file restores projects while preserving the current notes and milestones.
- Updated the import confirmation to explain whether one collection or the full workspace will be replaced.
- Added a restore writer that attempts to roll back previous localStorage values if a later collection write fails.
- Added tests for complete round-trip, empty collections, legacy compatibility, invalid records, duplicate IDs, size limits, all-collection restore, legacy preservation, and failed-write rollback.
- Updated README, Product Scope, Roadmap, and Project Status.
- M08 branch CI and manual browser verification remain pending.


## 2026-12-17 — M09 Workspace Reliability & Recovery

- Added a read-only Storage Health screen for the project, Knowledge Library, and Timeline collections.
- Reports empty, healthy, partially invalid, malformed, and inaccessible storage states, with record counts where available.
- Added backup-first recovery guidance and a refresh action.
- Diagnostics do not write, repair, or delete local data.
- Added automated tests for all diagnostic states and the three-collection summary.
- Added navigation and responsive styling.
- CI and manual browser verification are pending.

- Corrected the storage diagnostic declaration typing after CI identified a mismatch; the final M09 branch head passed GitHub Actions run #210 with 44 tests, TypeScript checking, and the Vite production build.
- Manual browser verification remains pending.


## M10 — Mobile navigation accessibility
- Added an accessible menu toggle for the mobile layout.
- The menu exposes Overview, Projects, Atlas Graph, Knowledge Library, Technology Tracker, Timeline, and Storage Health in a two-column layout.
- Selecting a destination closes the menu.
- Manual browser and assistive-technology checks remain pending.
