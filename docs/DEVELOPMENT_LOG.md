# Development Log

A factual record of meaningful project changes. Planned work is not recorded as completed.

## 2026-12-15 — Repository foundation

- Created the public repository `sk620311488-ux/dev-atlas` with `main` as the default branch.
- Added product scope, roadmap, architecture decisions, contribution guide, and project status.
- Development work is kept on dedicated feature branches; feature work is not pushed directly to `main`.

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
- Added GitHub Actions checks for unit tests, TypeScript checking, and the Vite production build.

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

## 2026-12-15 — Technology Tracker

- Added a derived technology inventory based on project technology lists.
- Grouped technology names case-insensitively and listed the projects using each technology.
- Added basic category labels, summary counts, and search.
- Added automated tests.
- Fixed TypeScript module resolution by explicitly importing the `.mjs` module paired with its `.d.mts` declaration.
- Corrected dashboard technology counts to ignore blank values and group case-insensitively.
- Added specific page subtitles for Atlas Graph and Technology Tracker.

## 2026-12-15 — Storage startup protection

- Changed startup loading to distinguish a confirmed empty workspace from inaccessible or malformed storage.
- The app no longer treats a failed storage read as a new installation and avoids automatic replacement writes in an unknown state.
- Added regression tests for unavailable storage and malformed saved JSON.
- Applied the same protection to Knowledge Library notes.

## 2026-12-15 — Automated verification

- GitHub Actions run #141 passed on the project and note storage protection revision.
- All 28 Node tests passed; TypeScript checking and the Vite production build passed.
- Manual browser, responsive-layout, and keyboard checks remained pending.

## 2026-12-16 — M07 Timeline

- Added a milestone model with project association, title, optional description, target date, and timestamps.
- Added a dedicated localStorage store with safe startup handling for empty, malformed, and inaccessible data.
- Added a Timeline screen with create, edit, delete, search, chronological ordering, and past/today/upcoming date labels.
- Preserved milestones when a linked project is deleted; the timeline labels those records as unlinked.
- Added automated storage tests, including validation of impossible calendar dates.
- Added responsive Timeline styling without introducing runtime dependencies.
- Updated README, product scope, roadmap, and project status.
- GitHub Actions run #176 passed: 34 tests, TypeScript checking, and Vite production build.

## 2026-12-16 — M08 Combined Workspace Backup

- Replaced project-only version 1 export with version 2 workspace backup containing projects, Knowledge Library notes, and Timeline milestones.
- Added validation for each collection, record fields, timestamps, collection size, and duplicate IDs before import.
- Kept compatibility with legacy version 1 project-only backups. Importing a version 1 file restores projects while preserving the current notes and milestones.
- Updated the import confirmation to explain whether one collection or the full workspace will be replaced.
- Added a restore writer that attempts to roll back previous localStorage values if a later collection write fails.
- Added tests for complete round-trip, empty collections, legacy compatibility, invalid records, duplicate IDs, size limits, all-collection restore, legacy preservation, and failed-write rollback.
- GitHub Actions run #189 passed: 38 tests, TypeScript checking, and Vite production build.

## 2026-12-17 — M09 Workspace Reliability & Recovery

- Added a read-only Storage Health screen for the project, Knowledge Library, and Timeline collections.
- Reports empty, healthy, partially invalid, malformed, and inaccessible storage states, with record counts where available.
- Added backup-first recovery guidance and a refresh action.
- Diagnostics do not write, repair, or delete local data.
- Added automated tests for all diagnostic states and the three-collection summary.
- Corrected the storage diagnostic declaration typing after CI identified a mismatch.
- GitHub Actions run #210 passed: 44 tests, TypeScript checking, and Vite production build.
- Manual browser verification remains pending.

## 2026-12-17 — M10 Mobile Navigation Accessibility

- Added an accessible menu toggle for the mobile layout with an accessible name, `aria-expanded`, and `aria-controls`.
- The menu exposes Overview, Projects, Atlas Graph, Knowledge Library, Technology Tracker, Timeline, and Storage Health in a two-column layout.
- Selecting a destination closes the menu.
- Merged PR #5 into `feat/workspace-recovery`; this did not merge the feature branch into `main`.
- GitHub Actions run [#219](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50065230777) passed the unit-test step, TypeScript check, and production build.
- Manual mobile browser, keyboard, and screen-reader verification remain pending.


## 2026-12-17 — M11 Code Atlas Blueprint Canvas foundation

- Created the dedicated `feat/code-atlas-foundation` branch from the active workspace feature branch; `main` remains untouched.
- Added a separate Code Atlas navigation destination, keeping the existing project-to-technology Atlas Graph intact.
- Added a Blueprint-inspired canvas prototype with module, file, service, and test nodes; relationship wires; search; zoom/reset controls; node selection; and a details inspector.
- Added responsive styling and a visible DEMO DATA indicator. The prototype uses sample data only and does not scan, upload, or analyse a repository.
- No graph runtime dependency or AI provider was added.
- Updated project status, roadmap, and architecture documentation. Automated CI and manual browser verification are pending.


## 2026-12-17 — M12 Repository Import & File Index (first implementation)

- Audited the Code Atlas component, app routing, project status, roadmap, package configuration, and existing storage/test conventions before implementation.
- Added an explicit folder picker where supported and a multi-file selection fallback.
- Added metadata-only indexing for Dart/Flutter and Python source files plus common project manifests.
- Added filtering of common generated/dependency directories, unsafe relative-path rejection, duplicate removal, deterministic path sorting, and a 5,000-file safety limit.
- Persisted only repository name, paths, file sizes, extensions, language labels, and summary counts in browser localStorage. Source file contents are not read or uploaded.
- Added a repository file list and index summary to Code Atlas. The existing node canvas remains explicitly labelled sample data until symbol and dependency analysis are implemented.
- Added automated tests for Flutter/Dart, Python, mixed repositories, ignored folders, duplicate and unsafe paths, persistence, storage failures, and malformed saved indexes.
- GitHub Actions run [#251](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50091024861) passed all 53 tests, TypeScript checking, and the production build. Browser/manual testing is still pending.


## 2026-12-17 — M13 Symbol Intelligence (first implementation)

- Created dedicated branch `feat/code-atlas-symbol-intelligence` from the Code Atlas foundation branch; `main` remains untouched.
- Added a lightweight, deterministic declaration recogniser for explicitly selected Dart and Python source files.
- Python extraction identifies classes, top-level functions, async functions, and class methods while distinguishing nested functions.
- Dart extraction identifies classes, enums, mixins, typedefs, extensions, accessors, top-level functions, and methods where the line-based recogniser can identify them.
- Added source line locations, declaration signatures, search/filtering, and a symbol details panel.
- Source contents are read locally in the browser only after the user selects files. Only symbol metadata is persisted; source contents are not uploaded or saved.
- Added 1 MiB per-file, 20 MiB per-scan, and 10,000-symbol safety limits.
- Added automated tests for Dart/Python declarations, nested Python functions, metadata persistence, malformed/unavailable storage, and file-size limits.
- The recogniser is intentionally described as heuristic, not a complete compiler parser. Verified dependency edges and graph integration remain future work.
- GitHub Actions run [#277](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50092700555) passed all 61 tests, TypeScript checking, and the production build. Manual browser testing remains pending.


## 2026-12-17 — M14 Incremental Repository Scanning (first implementation)

- Created dedicated branch `feat/incremental-code-scanning` from the M13 symbol-intelligence branch; `main` remains untouched.
- Added a local incremental scan cache containing file metadata and per-file symbol metadata, never source text.
- Added path/language/size/last-modified comparison to classify selected source files as new, changed, unchanged, or deleted.
- Reused cached symbols for unchanged files, re-analysed only new/changed files, replaced stale symbols for changed files, and removed symbols for deleted files.
- Added a Full rescan action for cases where metadata comparison is insufficient or users want a fresh analysis.
- Preserved the 1 MiB per-file, 20 MiB per-scan, and 10,000-symbol limits. The 20 MiB read budget applies to files actually re-analysed during the current scan.
- Added automated tests for change classification, reuse, replacement, deletion, full rescan, and local-storage failure handling.
- Metadata-based detection can miss a content change if path, size, and last-modified time all remain identical; a full rescan is the fallback. Browser verification remains pending.

- GitHub Actions run [#293](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50094102420) passed all 67 tests, TypeScript checking, and the Vite production build. Manual browser verification remains pending.


## 2026-12-18 — M15 Verified Dependency Graph (first implementation)

- Created dedicated branch `feat/verified-dependency-graph` from the M14 incremental-scanning branch; `main` remains untouched.
- Added deterministic extraction of Python `import` / `from … import` and Dart `import` / `export` / `part` directives.
- Resolved dependencies only when the target source file exists in the explicitly selected repository. No call-graph or AI-inferred edges are created.
- Added directional file-to-file dependency rows with exact source path, line number, and original directive evidence. Unresolved/external imports are listed separately and are never shown as verified edges.
- Added a local per-file import metadata cache. It reuses records for unchanged files, refreshes changed/new files, and drops deleted files using the M14 scan plan. Source contents remain transient.
- Dart relative imports and same-package `package:` imports are supported when the package name is available from a selected `pubspec.yaml`. Python absolute/relative module resolution is first-pass and may not cover every packaging or interpreter path configuration.
- Automated CI and manual browser verification are pending at the time of this log entry; see the feature branch workflow for the latest result.

- Added a symbol-to-file dependency inspector: selecting a declaration now shows verified incoming/outgoing file edges for that symbol's source file, and selecting an edge opens its source evidence.
- Added regression coverage for nested Python relative imports. Final CI after these additions is pending; browser verification remains pending.

- Final M15 GitHub Actions run [#329](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50299934332) passed all 76 tests, TypeScript checking, and the Vite production build. Manual browser verification against representative Flutter and Python repositories remains outstanding.

## 2026-12-18 — M16 Blueprint canvas integration (first implementation)

- Created dedicated branch `feat/blueprint-real-repository-graph` from the M15 verified dependency graph branch; `main` remains untouched.
- Replaced the sample-only canvas with a repository-aware view whenever a repository index is loaded. Each selected Dart/Python source file is represented as a file node; verified dependency edges are drawn directionally between resolved selected files.
- Added file selection, incoming/outgoing dependency inspection, evidence line references, shared search, zoom controls, and explicit 120-file / 250-edge display caps.
- Kept the sample canvas as the empty-state experience before a repository is imported, with a clear DEMO DATA label. The imported-repository view is labelled LIVE REPOSITORY GRAPH.
- Unresolved/external imports remain separate and are never drawn as verified edges. No source text is uploaded or persisted; no AI or graph library was added.
- Python and Dart resolution remain first-pass heuristic; this change visualises the existing M15 evidence and does not claim compiler-level correctness.
- Automated CI and manual browser/mobile verification are pending. The user will perform the first manual preview check after this implementation.


## 2026-12-19 — M17 first implementation

- Created `feat/m17-github-dependencies-hierarchical-graph` from the M16 Blueprint graph branch; `main` remains untouched.
- Added a public GitHub importer using repository metadata, recursive Git trees, and raw file retrieval. The importer accepts repository URLs and optional branch names, applies file/source-size limits, and never requests or stores a GitHub token.
- Reused the existing local scan pipeline for imported files so symbols and verified internal import evidence continue to be produced locally.
- Added first-pass external dependency extraction from Dart and Python project manifests. Declared packages are presented separately from verified source-file imports; manifest parsing is intentionally lightweight and is not a package-manager lockfile resolver.
- Replaced the flat repository file canvas with progressive module navigation: project module overview → selected module files → linked destination modules for cross-module dependencies.
- Added unit tests for GitHub URL parsing, Dart/Python manifest extraction, and hierarchical module grouping.
- Automated CI and manual browser/mobile verification are pending. Public GitHub API rate limits apply; private-repository OAuth and compiler-grade dependency resolution are not included.


## M18 — Fix repository module grouping and visual connections

## 2026-12-19 — M19 responsive graph UI

- Created `feat/m19-responsive-graph-ui` from the M11–M18 stabilization branch; `main` remains untouched.
- Replaced the fixed-coordinate module SVG overlay and clipped wide card layout with a responsive architecture overview: module nodes plus a distinct relationship map. Each relationship displays source, direction, verified import count, destination, and a navigation action. This avoids drawing inaccurate wires between cards whose positions are controlled by CSS layout.
- Reworked module drill-down into a file-node view and a selected-file dependency inspector. The inspector lists verified incoming/outgoing file edges with exact evidence line numbers and can navigate to a connected module/file.
- Added desktop multi-column and two-panel layouts, plus mobile single-column and stacked layouts with no forced 900px minimum width. The inspector becomes non-sticky on small screens.
- M19 changes presentation only. It does not modify the parser, dependency resolver, source limits, or persisted analysis data.
- Automated CI and manual browser verification are pending.


The mobile preview exposed a hierarchy bug: GitHub imports prefixed every file path with the repository directory, causing the module grouper to classify the entire project as one module. M18 detects and strips a shared wrapper directory before grouping. The module overview now renders directional SVG wires between module cards using verified internal import edges, displays aggregated counts, and lets a connection open its destination module. The map is horizontally scrollable on narrow screens. Added regression coverage; CI and manual verification remain pending.


## 2026-12-20 — M20 Blueprint visual graph canvas (first implementation)

- Created `feat/m20-blueprint-visual-graph` from the M19 responsive graph branch; `main` remains untouched.
- Replaced the module overview's card grid with a desktop-first graph canvas: positioned module nodes, SVG directional wires for verified cross-module imports, and import-count labels.
- Replaced the module file-card list with positioned file nodes and SVG wires for verified file dependencies within the active module.
- Preserved node selection, the dependency inspector, evidence line references, and destination navigation.
- The graph canvas uses a three-column desktop layout with horizontal overflow on narrow screens. No dependency parsing or resolution rules were changed.
- Automated CI and manual desktop verification are pending.


## 2026-12-20 — M21 Progressive dependency explorer

- Created `feat/m21-progressive-dependency-explorer` from the M20 visual graph branch.
- Reworked Code Atlas to reveal architecture progressively: modules first, nested directories next, then files.
- Selecting a file separates incoming and outgoing verified import relationships and shows source evidence.
- Cross-module navigation retains the original selected file and displays only files in the destination module connected to it.
- Added potential change-impact analysis through reverse traversal of verified import edges, with direct and transitive dependants separated and cycle-safe traversal.
- No parser or resolver semantics were changed. Automated CI and manual browser testing remain pending.


## 2026-12-20 — M22 Full Repository Graph

- Created `feat/m22-full-repository-graph` from the M21 progressive dependency explorer branch.
- Added a second graph mode for a complete file-level repository overview, retaining all M21 progressive navigation and impact analysis.
- Full graph groups source files into module lanes and draws directional SVG paths for verified imports. Added all-connections and selected-file-focus modes.
- Corrected connected-module navigation to use the canonical module path instead of its identifier.
- CI and desktop browser verification are pending.


## 2026-12-21 — M23 local MCP agent intelligence

- Added a standalone stdio MCP server for local repository analysis.
- Reused the existing deterministic Dart/Python indexing, symbol, dependency, external manifest, and hierarchical graph functions rather than creating a second parser.
- Added read-only agent tools for repository summary, refresh, search, symbol context, verified dependencies, potential impact, modules, and bounded source excerpts.
- Rewrote README around current DevAtlas visual code intelligence and documented local MCP setup and evidence semantics.
- Automated CI and manual MCP-host verification remain pending.


## 2026-12-21 — M24 multi-language and large-repository scanner

- Added first-pass JavaScript, TypeScript, Java, Go, and Rust source adapters to the local MCP scanner; Dart and Python remain supported.
- Added declaration extraction and explicit import discovery, with conservative local resolution for supported path/module layouts. Unresolved imports remain separate from verified edges.
- Increased MCP discovery cap to 20,000 files, source file cap to 2 MiB, total source text cap to 100 MiB, and symbol cap to 50,000.
- Added language-adapter tests. Automated CI and manual MCP-client verification are pending.
- These are heuristic adapters, not compiler-grade parsers; external package inventory for the new ecosystems is not yet complete.
\n\n## 2026-12-21 — M25 Function Intelligence & Call Graph MCP

- Added a separate function/method call graph for Dart, Python, JavaScript, TypeScript, Java, Go, and Rust.
- Exposed `get_function_call_graph` and `analyze_function_impact` through the local read-only MCP server.
- Added source-line evidence, member-call candidate labels, unresolved-call reporting, and bounded cross-file graph results.
- Kept function-level intelligence separate from the main architecture graph.
- Added regression coverage for direct and member calls, ambiguous and unindexed targets, Java declarations, cross-file scope, and impact traversal.
- Added an automated MCP stdio protocol test that starts the server, performs initialize, checks tools/list, and invokes get_file against a selected local fixture.
- Final M25 CI passed 106/106 tests, TypeScript check, and production build (run #50717584037).

## 2026-12-21 — M24 review hardening integrated into M25

- Fixed JS/TS commented-import false positives and parent-relative path normalization.
- Added grouped Go import parsing, nested go.mod root tracking, and dependency edges to every indexed file in an imported Go package.
- Added Java import resolution beneath detected Maven/Gradle source roots.
- Replaced repeated source-prefix scans for symbol line numbers with a precomputed line-start index.
- Enforced the global MCP symbol budget during extraction; kept browser-persisted symbol metadata at its separate 10,000-symbol cap.
- M24 CI passed 98/98 tests, TypeScript check, and production build (run #50716350259).

## 2026-12-21 — Mainline release integration

- Created a release integration branch from main rather than merging the older M22 feature branch wholesale; this preserved the existing Electron packaging and Pages workflows.
- Integrated the local MCP server, seven-language scanner, function-call graph, regression tests, and updated project documentation.
- Preserved Electron desktop build scripts and added MCP dependencies and commands.
- Fixed function-call body boundaries so expression-bodied arrow functions do not absorb calls from the next declaration.
- Set package version to 0.2.0. Mainline CI passed 106/106 tests, TypeScript check, and production build (run #50717809369).
- GitHub Pages deployment succeeded (run #50717809365).
- Windows installer packaging and GitHub Release publication succeeded (run #50717809379); v0.2.0 includes DevAtlas.Setup.0.2.0.exe.


## 2026-12-21 — Responsive Code Atlas correction

- Added narrow-screen layout rules for the overview statistics, Code Atlas heading, GitHub import form, repository actions, status messages, and graph panels.
- Preserved intentional scrolling inside the full repository graph rather than allowing the entire page to overflow.
- Improved GitHub API rate-limit and branch error messages.
- Clarified that browser import currently supports Dart/Python while the wider language adapters are MCP-only.
- Updated the app's displayed version label to v0.2.0.
- Automated and manual device verification is pending.


## 2026-12-21 — v0.2.0 responsive refresh completed

- PR #19 merged to main; responsive import controls, repository actions, stats cards, and graph panels were updated for tablet/mobile widths.
- PR CI passed: unit tests, TypeScript check, and production build (run #50798979558).
- Main CI passed (run #50799313357).
- GitHub Pages deployment passed (run #50799313355).
- Windows x64 installer rebuilt; the old v0.2.0 release and tag were replaced after successful test/build/package steps (run #50799313259).
- Confirmed v0.2.0 release now contains `DevAtlas.Setup.0.2.0.exe`.
- Mobile browser smoke test at 390px reported document/body width 375px and no horizontal page overflow; import controls stack and version label reads v0.2.0.
- Physical-device and accessibility testing remain pending.


## 2026-12-21 — M26 shared multilingual browser and MCP adapters

- Moved JavaScript, TypeScript, Java, Go, and Rust adapter logic into src/lib/languages/adapters.mjs, alongside Dart/Python language recognition.
- Preserved the MCP import path through mcp-server/languageSupport.mjs as a compatibility re-export.
- Expanded browser repository indexing, local folder selection, and public GitHub import to recognise seven source languages.
- Connected browser symbol extraction and additional-language dependency edges to the existing progressive/full graph pipeline. Dart/Python retain incremental cache behaviour; the other five languages are locally analysed on each import.
- Added first-pass external dependency extraction for npm, Go modules, Cargo, Maven, and Gradle manifests.
- Improved default-branch and GitHub rate-limit messages and added tests for multilingual indexing, adapter declarations, dependency edges, manifests, and default-branch selection.
- Source text remains transient and is not persisted or uploaded by DevAtlas. Browser and MCP analysis share adapters but retain separate index limits.
- CI passed: 113/113 tests, TypeScript check, and production build (run #50801791409). Manual real-repository browser verification remains pending.
