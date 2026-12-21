# DevAtlas — Project Status

This is the persistent handover note for future development sessions. Source code and actual check results take priority over plans.

**Last updated:** 2026-12-21  
**Current phase:** M25 — Function Intelligence & Call Graph MCP (implementation complete; review pending)  
**Current release:** Not released  
**Repository visibility:** Public  
**Active feature branch:** `feat/m25-function-call-graph-mcp` (based on M24)  
**Open pull requests:** [PR #15 — M24 multi-language and large-repository support](https://github.com/sk620311488-ux/dev-atlas/pull/15) targets `feat/m22-full-repository-graph`. [PR #16 — M25 function intelligence and MCP](https://github.com/sk620311488-ux/dev-atlas/pull/16) targets `feat/m24-multilanguage-large-repo`. Neither PR is merged into `main`.

## M25 — Function Intelligence & Call Graph MCP (implementation complete; review pending)

- Added a separate function/method call graph for indexed source files across Dart, Python, JavaScript, TypeScript, Java, Go, and Rust.
- Added source-line evidence, member-call candidate labels, and unresolved-call reporting for ambiguous names and calls without an indexed target.
- Added MCP tools `get_function_call_graph` and `analyze_function_impact`.
- Scoped graph queries retain connected nodes from other files, preserving cross-file call edges while keeping results bounded.
- Reverse impact traversal reports direct and transitive potential callers; it does not guarantee runtime breakage.
- Function-level results remain separate from the main architecture graph, so its visibility is unchanged.
- Call resolution remains heuristic static-name matching, not compiler-grade analysis. Dynamic dispatch, overloads, reflection, callbacks, aliases, and generated code may remain unresolved.
- Automated verification passed on M25 head commit `888a0d98f93f5b87a165c0d36ebade007e63761f`: 95/95 tests, TypeScript check, and production build. Manual MCP-host connection testing is still pending.
- The dedicated in-app function graph UI has not yet been implemented; this milestone exposes the detailed graph through MCP.

## Product summary

DevAtlas is a local-first developer workspace. Existing tools organise projects and knowledge; Code Atlas adds a Blueprint-inspired visual canvas for exploring software architecture.

## Implemented modules

- **Project Hub:** create, edit, delete, search, and view projects.
- **Workspace backup:** version 2 JSON export and validated restore for projects, notes, and milestones; version 1 project-only imports remain supported.
- **Atlas Graph:** read-only SVG map derived from project and technology records.
- **Knowledge Library:** create, edit, delete, and search project-linked notes.
- **Technology Tracker:** searchable technology inventory derived from project records.
- **Timeline:** create, edit, delete, search, and chronologically view project milestones. Milestones remain as unlinked records if their project is deleted.
- **Storage Health:** read-only diagnostics for project, note, and milestone localStorage collections, with backup-first recovery guidance.
- **Mobile navigation:** a menu toggle reveals all workspace destinations on small screens; selecting a destination closes the menu.
- **Code Atlas:** a Blueprint-inspired sample canvas plus local Dart/Flutter and Python file and symbol indexes. M14 adds metadata-based incremental scanning. M15 extracts explicit Dart/Python import directives, resolves them only to files present in the selected repository, and displays directional verified file connections with source-line evidence. Per-file import metadata is cached locally and reused for unchanged files. Unresolved/external imports are listed separately. Only file/import/symbol metadata is persisted; source text is not uploaded or saved.

## Workspace backup and restore

- Version 2 backup contains `projects`, `notes`, and `milestones` with a shared export timestamp.
- Each collection is validated for record shape, timestamps, size limit, and duplicate IDs before restore.
- Legacy version 1 backups restore projects only and preserve current notes and milestones.
- Import confirmation explains which collections will be replaced.
- Restore attempts to roll back previous localStorage values if a later write fails. Browser storage failures can still limit rollback guarantees.
- Import size limit remains 5 MB.

## Timeline data and behaviour

- Milestones use a separate localStorage key: `dev-atlas.milestones.v1`.
- Each milestone has an ID, project ID, title, description, target date, and created/updated timestamps.
- Milestones are sorted by target date; past, today, and upcoming labels are derived from the date.
- A milestone requires a currently existing project when created or edited.
- Deleting a project does not delete its milestones.
- Timeline storage distinguishes an empty timeline from malformed or inaccessible storage and skips automatic writes in the unknown state.
- Timeline milestones are included in version 2 combined workspace backups.

## Technology

- React 19, TypeScript, Vite, handwritten CSS.
- Browser localStorage for projects, notes, and milestones.
- React-rendered SVG for Atlas Graph and a separate Blueprint-style Code Atlas canvas.
- Code Atlas imports selected folders/files and indexes Dart/Python source metadata locally. It ignores common generated/dependency folders, limits the file index to 5,000 files, and persists metadata in browser localStorage. M13 adds heuristic declaration extraction. Browser persistence keeps a 10,000-symbol cap; the local MCP scanner has a separate 50,000-symbol cap and 2 MiB per-file / 100 MiB per-scan source-read limits. M14 stores per-file symbol metadata locally and compares path, language, size, and last-modified time to decide what to rescan. M15 extracts Python import/from-import and Dart import/export/part directives from the same explicitly selected files, resolves local targets, and stores only import metadata and evidence. Identical metadata is treated as unchanged; a full rescan is available. Source text is transient and not persisted or uploaded.
- Node.js built-in test runner and GitHub Actions.

No AI service, cloud backend, graph library, or additional runtime dependency is required.

## Storage health and recovery

- The Storage Health screen inspects all three local collections without writing, deleting, or repairing data.
- It distinguishes empty, healthy, partially invalid, malformed, and inaccessible collections.
- It reports readable and total record counts when available and gives backup-first recovery guidance.
- A healthy result only means the current loader accepted the records; it is not a guarantee against device or browser failure.

## Code Atlas direction

- Product direction: Blueprint-inspired 2D canvas as the primary code exploration experience.
- AI architecture: hybrid. Deterministic analysis will establish verified facts; optional AI may explain code and reason about potential change impact.
- AI is not integrated yet. No source code is transmitted to any provider.
- The node canvas still uses clearly labelled sample data. File and symbol lists are real local analysis results; source text is read only after explicit selection and is not uploaded or persisted. The symbol recogniser is line-based and heuristic, not a complete Dart/Python parser.
- Next: verify dependency resolution against real Flutter and Python repositories, then link dependency nodes into the canvas and build change-impact analysis.

## Verification status

| Check | Status |
|---|---|
| M07 automated tests | Passed: 34 tests; TypeScript check and Vite production build passed on run #176 |
| M08 automated tests | Passed: 38 tests; TypeScript check and Vite production build passed on run #189 |
| M09 automated tests | Passed: 44 tests; TypeScript check and Vite production build passed on run #210 |
| M10 automated test step | Passed on GitHub Actions run #219 |
| M10 TypeScript check and production build | Passed on GitHub Actions run #219 |
| Manual browser testing | Not yet performed |
| Responsive, keyboard, and screen-reader review | Not yet performed |
| M12 repository index automated verification | Passed: 53 tests, TypeScript check, and production build on run #251 |
| M13 symbol extraction automated verification | Passed: 61 tests, TypeScript check, and production build on run #277 |
| M14 incremental scan automated verification | Passed: 67 tests, TypeScript check, and production build on run #293 |
| M15 dependency graph automated verification | Passed: 76 tests, TypeScript check, and production build on run #329 |
| M11–M15 manual browser/mobile verification | Not yet performed; import, source scanning, persistence, incremental change detection, deletion, full rescan, real-project dependency resolution/evidence, and responsive graph panel need browser testing |
| Release | Not done |

M10 workflow run [#219](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50065230777) completed successfully on commit `3060d0fc3971d1bc336447754a0cefbda8c57653`. M12 workflow run [#251](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50091024861) completed successfully on commit `d83d65afb2360746b4738e36b913d2986357c69f`: all 53 tests passed, followed by successful TypeScript checking and production build. M13 workflow run [#277](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50092700555) completed successfully on commit `cd2110f681794cff7c9eb40becb14b7a415f483a`: all 61 tests passed, followed by successful TypeScript checking and production build.  M14 workflow run [#293](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50094102420) completed successfully on commit `b2195eeac9d2ac518108633191af4b6c20887a84`: all 67 tests passed, followed by successful TypeScript checking and production build. M15 workflow run [#329](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50299934332) completed successfully on commit `f4ee08a10d8587833a7cdd7a7aab2d1c8a6b6461`: all 76 tests passed, followed by successful TypeScript checking and production build. Do not infer a manual browser check from CI.


- M16 Blueprint canvas integration (first implementation): imported source files now replace sample canvas nodes; verified internal dependency edges are drawn between real file nodes, with file selection, incoming/outgoing connection inspection, search, zoom, and explicit display caps. The canvas remains sample-only until a repository is imported. Unresolved imports are not drawn. Package/module resolution remains first-pass heuristic.
- M16 automated verification: pending for this branch. Manual browser/mobile verification is pending and is the next user check.

## Known limitations

- Project, note, and milestone data are stored locally in the current browser, not synced between devices.
- Combined backup writes all three local collections; rollback is attempted if a write fails.
- Atlas Graph and Technology Tracker are derived views, not full editors.
- Manual browser interaction, responsive layout, keyboard navigation, and screen-reader behaviour remain unverified.
- The stylesheet imports Google Fonts.

## Next steps

1. Verify folder and multi-file import, persisted index reload, search, and index removal in a browser.
2. Verify the importer on desktop and mobile; folder selection may not be available in every mobile browser, so multi-file selection is the fallback.
3. Decide how repository indexes should be included in portable workspace backups.
4. Verify M13 symbol extraction and refine parser accuracy for Dart/Python declarations.
5. Verify M14 incremental scanning and M15 dependency resolution in a browser; keep sample canvas relationships visibly distinct from verified file dependencies.
6. Complete outstanding manual workflows for navigation, backup/restore, and storage recovery.
7. Review public repository contents for secrets and personal data before announcing a release.

## Project rules

1. Keep feature work on dedicated branches; do not push directly to `main`.
2. Keep modules small and understandable.
3. Core workflows must remain useful without AI, paid APIs, accounts, or a cloud backend; optional AI must be explicitly enabled.
4. Distinguish automated CI verification from manual browser verification.
5. Update this status and the development log after meaningful changes.


## M17 — Git import, dependency intelligence and hierarchical graph (first implementation)

- Added public GitHub repository URL and optional branch import through the GitHub REST tree API and raw file endpoints; no token is requested and source is processed in the browser.
- Added Dart/Python manifest dependency extraction for pubspec.yaml, requirements.txt, pyproject.toml, Pipfile, setup.py and setup.cfg.
- Added module-first navigation: repository overview shows grouped modules; opening a module shows its files and connected modules; cross-module links navigate to the destination module.
- Added unit coverage for URL parsing, manifest dependency extraction, and module graph grouping.
- Implementation is on `feat/m17-github-dependencies-hierarchical-graph`; `main` remains untouched.
- Automated CI and manual browser verification are pending. Public GitHub API rate limits apply; private repository OAuth, compiler-grade package resolution, and full lockfile/version resolution are not included.


## M18 — Architecture canvas correction

## M19 — Responsive graph UI (implementation)

- Reworked the module overview into a responsive architecture map with distinct module nodes and a separate verified relationship map. Each connection shows direction, import count, and a direct action to inspect the destination module.
- Reworked module drill-down into a file-node workspace with a selected-file dependency inspector. Incoming and outgoing verified edges show the other file, evidence line, and cross-module navigation where applicable.
- Desktop uses a multi-column node layout and a two-panel file/inspector workspace. Narrow screens switch to a single-column layout, stacked dependency rows, and a non-sticky inspector to avoid clipped cards and sideways overflow.
- No dependency-analysis rules, import formats, data schemas, or source scanning behaviour were changed in M19; the UI presents the existing verified evidence only.
- Implementation branch: `feat/m19-responsive-graph-ui`; `main` remains untouched. CI and manual desktop/mobile verification are pending.


- Corrected module grouping for GitHub imports that include a shared repository-root directory, so paths such as `Sudarshan-mobile-main/lib/features/...` are grouped by their real code areas rather than as one repository-wide module.
- Added a scrollable module architecture canvas with directional SVG wires and verified import counts between module nodes. Selecting a connection opens its destination module.
- Existing file drill-down and per-file dependency evidence remain in place. Wires are derived only from verified internal imports; unresolved/external packages are not drawn as verified.
- Added regression coverage for repository-root-prefixed paths and cross-module aggregation.
- Automated verification pending; manual mobile/browser verification still required.


## M20 — Blueprint visual graph canvas

- Replaced the card-grid-only module overview with a desktop-first, scrollable Blueprint canvas containing positioned module nodes and SVG directional wires for verified cross-module imports.
- Replaced the file-card list inside a selected module with positioned file nodes and SVG wires for verified dependencies between files in that module.
- Kept node selection and the existing dependency inspector/evidence navigation. Connection evidence remains available below the module graph; no inferred edges are drawn.
- The graph canvas uses a wide, three-column node layout designed for desktop exploration; narrow screens can scroll the canvas horizontally.
- Branch: `feat/m20-blueprint-visual-graph`. Automated CI and manual desktop verification are pending.


## M21 — Progressive dependency explorer

- Replaced the all-at-once file graph with progressive navigation: repository modules → nested folders/modules → files.
- Selecting a file shows incoming and outgoing verified imports separately, including evidence file paths and line numbers.
- Cross-module navigation preserves the original selected file and filters the destination module to only files connected to that original selection.
- Selecting a connected file updates the dependency view and computes potentially affected files by reverse traversal of verified imports, separating direct from transitive dependants.
- Circular dependency traversal is guarded with a visited set. Impact results are potential impact, not a claim that every dependant will break.
- The graph does not fabricate dependencies; unresolved/external imports remain outside the verified graph.
- Branch: `feat/m21-progressive-dependency-explorer`. Automated CI and browser verification pending.


## M22 — Full Repository Graph

- Added a separate Full Repository Graph mode alongside the M21 Progressive Explorer; neither replaces the other.
- Full mode displays every indexed source file in module lanes with directional SVG wires for verified file-to-file imports.
- Selecting a file highlights its incoming/outgoing connections; users can switch between all connections and selected-file focus.
- The canvas is intentionally scrollable in both directions for repositories larger than the viewport. Layout is deterministic by module and file path order; dense graphs can still have crossing wires.
- Fixed progressive connected-module navigation to open the actual module path rather than the module ID, preventing an empty folder view.
- External/unresolved imports are not drawn as verified connections. Automated CI and desktop browser testing pending.
- Branch: `feat/m22-full-repository-graph`.


## M23 — Local MCP agent intelligence

- Added a standalone local MCP server under `mcp-server/`, using stdio transport and the official MCP TypeScript server SDK.
- The server scans only the absolute repository directory supplied at launch, then reuses existing Dart/Python symbol extraction, verified import analysis, external manifest parsing, and module grouping.
- Read-only tools: `get_repository_summary`, `refresh_repository_index`, `search_code`, `get_symbol_context`, `get_dependencies`, `analyze_impact`, `list_modules`, `get_module`, and bounded `get_file`.
- Source code remains local. The server does not execute project code, modify repository files, follow directory symlinks, or read outside the configured repository root.
- The MCP index is separate from browser localStorage and is an in-memory snapshot. Call refresh after edits.
- Coverage remains first-pass Dart/Python only with 5,000-file, 1 MiB/file, 20 MiB/scan, and 10,000-symbol limits. Verified dependency edges require explicit imports that resolve to indexed files.
- Automated CI and live MCP-host verification are pending; do not describe the MCP integration as fully verified until both are completed.
