# Development Roadmap

The roadmap records implementation status, not promises or deadlines. A feature is not fully verified until automated checks and relevant manual checks are complete.

## M00 — Repository foundation
- [x] Product definition and scope
- [x] Architecture decisions
- [x] Contribution guide
- [x] Project status and handover notes

## M01 — Web application shell and Project Hub
- [x] React + TypeScript + Vite application
- [x] Responsive dashboard and navigation
- [x] Project cards, create/edit/delete/search, and local persistence
- [ ] Manual browser, responsive, and keyboard verification

## M02 — Project backup and restore
- [x] Versioned JSON export and validated project restore
- [x] File size limit, replacement confirmation, and empty-workspace restore
- [x] Combined workspace backup for projects, Knowledge Library notes, and Timeline milestones (M08)
- [x] Preserve import compatibility with legacy version 1 project-only backups
- [x] Validate collection records and duplicate IDs
- [x] Add rollback handling for failed localStorage writes

## M03 — Atlas Graph
- [x] Derive project and technology nodes
- [x] Draw project-to-technology connections with SVG
- [x] Select a project and highlight its links
- [ ] Manual interaction and responsive verification
- [ ] Evaluate whether custom architecture nodes/edges are needed

## M04 — Knowledge Library
- [x] Create, edit, delete, search, and link notes to projects
- [x] Preserve notes when a linked project is deleted
- [x] Local storage warning and startup protection
- [x] Automated storage tests
- [ ] Manual browser verification
- [x] Include notes in combined backup

## M05 — Technology Tracker
- [x] Derive and categorise technology inventory
- [x] Case-insensitive grouping and search
- [x] Automated inventory tests
- [ ] Manual browser verification

## M06 — Reliability and verification
- [x] Protect Project Hub and Knowledge Library from unsafe startup writes
- [x] Add regression tests for unavailable and malformed storage
- [x] Previous branch CI passed 28 tests, TypeScript check, and Vite production build
- [ ] Browser workflow testing
- [ ] Responsive and keyboard/accessibility review

## M07 — Timeline
- [x] Define milestone model and storage format
- [x] Add milestone creation and editing
- [x] Add milestone deletion and search
- [x] Show milestones chronologically with date status
- [x] Preserve milestones as unlinked when a project is deleted
- [x] Add automated storage tests
- [ ] Manual browser verification

## M08 — Combined Workspace Backup
- [x] Export projects, notes, and milestones in version 2 JSON
- [x] Validate all collections before restore
- [x] Preserve version 1 project-only import compatibility
- [x] Preserve notes and milestones when importing a legacy version 1 file
- [x] Add rollback handling and automated restore tests
- [ ] Manual browser export/import and failure-path verification

## M09 — Workspace Reliability & Recovery
- [x] Add read-only storage health checks for projects, notes, and milestones
- [x] Distinguish empty, healthy, partially invalid, malformed, and unavailable storage
- [x] Show record counts and safe recovery guidance without changing stored data
- [ ] Manual browser verification of each storage state and recovery guidance

## M10 — Mobile navigation accessibility
- [x] Add a visible mobile menu control
- [x] Reveal all workspace destinations on small screens, including Atlas Graph and Storage Health
- [x] Expose expanded/collapsed state to assistive technology
- [x] Close the menu after selecting a destination
- [x] GitHub Actions run #219 passed the automated test, TypeScript check, and production build steps
- [ ] Manual mobile browser verification
- [ ] Keyboard and screen-reader verification

## M11 — Code Atlas Blueprint Canvas foundation
- [x] Add a separate Code Atlas destination without changing the existing Atlas Graph
- [x] Add a Blueprint-inspired canvas with module, file, service, and test node styles
- [x] Add relationship wires, node selection, an inspector, search, zoom, and reset controls
- [x] Label initial architecture content clearly as sample/demo data
- [x] Add repository import and a safe metadata-only file index (M12 first slice)
- [ ] Verify canvas behaviour at desktop and mobile widths
- [x] Previous canvas commits passed GitHub Actions tests, TypeScript check, and production build

## M12 — Repository Import & File Index (in progress)
- [x] Import a project folder where browser folder selection is supported, with multi-file selection as a fallback
- [x] Index Dart (`.dart`) and Python (`.py`) source files plus common project manifests
- [x] Ignore common generated/dependency folders and reject unsafe relative paths
- [x] Persist metadata-only repository indexes locally and allow re-import/removal
- [x] Cap an index at 5,000 files and display a clear truncation notice
- [x] Pass GitHub Actions run #251: 53 tests, TypeScript check, and production build
- [ ] Verify folder and multi-file selection, persistence, filtering, and removal in a browser
- [ ] Replace demo canvas nodes with imported file/folder nodes after the file index is verified
- [x] Add first-pass local Dart/Python declaration extraction in M13

## M13 — Symbol Intelligence (first implementation in progress)
- [x] Read explicitly selected Dart/Python source files locally in the browser
- [x] Extract first-pass classes, functions, methods, and selected Dart declarations with source line locations
- [x] Persist symbol metadata only; do not persist or upload source contents
- [x] Add per-file (1 MiB), per-scan (20 MiB), and symbol-count safety limits
- [x] Add symbol search, selection, source location, and signature preview
- [x] Add automated tests for Dart/Python declarations, nested Python functions, storage, and size limits
- [x] Pass GitHub Actions run #277: 61 tests, TypeScript check, and production build
- [ ] Manually verify import, symbol results, persistence, and responsive layout
- [ ] Improve multiline and complex declaration recognition; a complete parser is not included in this first pass

## M14 — Incremental Repository Scanning (first implementation)
- [x] Compare selected source-file path, language, size, and last-modified metadata with the previous local scan
- [x] Classify files as new, changed, unchanged, or deleted
- [x] Reuse cached symbol metadata for unchanged files and analyse only new/changed files
- [x] Replace symbols for changed files and remove symbols for deleted files
- [x] Add an explicit full-rescan action
- [x] Keep source text transient and preserve the 1 MiB/file, 20 MiB/scan, and 10,000-symbol limits
- [x] Add automated tests for classification, cache reuse, deletion, full rescan, and storage failures
- [x] Pass GitHub Actions run #293: 67 tests, TypeScript check, and production build
- [ ] Verify repeated folder import, changed-file detection, deletion, and full rescan in a browser
- [ ] Consider content hashing or stronger file identity if metadata-only change detection proves insufficient

## M15 — Verified Dependency Graph (first implementation)
- [x] Extract explicit Python import/from-import and Dart import/export/part directives
- [x] Resolve only to matching source files in the explicitly selected repository
- [x] Store per-file import metadata locally and reuse it for unchanged files
- [x] Rebuild edges when files change and remove edges when files are deleted
- [x] Show directional file-to-file connections with source line and original directive evidence
- [x] Link the selected symbol's file to its verified incoming/outgoing dependency edges
- [x] Separate unresolved/external imports from verified edges; never draw them as verified
- [x] Add automated tests for Dart/Python resolution, relative imports, cache reuse, deletion, and evidence
- [x] Pass GitHub Actions run #329: 76 tests, TypeScript check, and production build
- [ ] Verify dependency results against real Flutter and Python repositories in a browser
- [ ] Expand resolver coverage for complex Python package layouts and Dart package configurations

## Later evaluation — not commitments
- Desktop packaging with Tauri.
- SQLite persistence for desktop.
- Optional sync or collaboration.

Do not start later modules simply to increase feature count. Complete browser verification and improve data portability before expanding scope.


## M16 — Blueprint canvas integration

- First implementation displays imported repository source files as canvas nodes and explicit, resolved dependency directives as directional wires.
- Selecting a file reveals verified incoming/outgoing file relationships and evidence line numbers.
- Unresolved/external imports remain outside the verified graph. The canvas shows up to 120 source files and 250 edges per view; search narrows the visible graph.
- Current Python and Dart resolution remains first-pass heuristic, not compiler-grade. Manual browser/mobile validation is required before considering this complete.


## M17 — Git import, external dependency intelligence and hierarchical graph (first implementation)
- [x] Import public GitHub repositories by URL and optional branch without requesting a token
- [x] Reuse the existing local file/symbol/dependency analysis pipeline for imported GitHub source files
- [x] Extract declared Dart/Python packages from supported manifests and show them separately from verified internal imports
- [x] Group repository source files into modules and show module overview before file-level detail
- [x] Show cross-module dependency links at module level and navigate into the connected module
- [x] Add tests for GitHub URL parsing, manifest extraction, and hierarchical grouping
- [ ] Pass CI (unit tests, TypeScript check, production build)
- [ ] Manually test public repository import, branch selection, rate-limit/error states, dependency inventories, and module navigation on desktop/mobile
- [ ] Improve manifest parsing and add lockfile-backed resolved versions; private repository OAuth remains a later security-reviewed feature


## M18 — Architecture canvas correction

## M19 — Responsive graph UI
- [x] Replace the cramped module overview with responsive module nodes and a readable verified relationship map
- [x] Show directional module dependencies and verified import counts with destination navigation
- [x] Replace the plain file-card drill-down with a file-node workspace and selected-file dependency inspector
- [x] Make cross-module file dependencies navigable from the inspector
- [x] Adapt desktop and mobile layouts independently; prevent forced-width canvas overflow on phones
- [ ] Pass unit tests, TypeScript check, and production build on the M19 branch
- [ ] Manually verify graph layout, navigation, touch scrolling, and readable node details on desktop and phone

- [x] Strip a shared repository wrapper folder before deriving source modules
- [x] Render verified module-to-module directional wires on a scrollable canvas
- [x] Make verified connection summaries navigate to destination modules
- [x] Add regression tests for GitHub root-prefixed paths and aggregated module edges
- [ ] Run CI and verify the imported Sudarshan repository on mobile and desktop


## M20 — Blueprint visual graph canvas

- [x] Replace the module card grid with positioned module nodes and directional SVG dependency wires.
- [x] Replace the file card list with positioned file nodes and verified file-to-file wires within the selected module.
- [x] Preserve evidence-backed dependency inspection and module/file navigation.
- [ ] Verify desktop graph readability, large-repository behaviour, zoom/pan interactions, and responsive fallback in a real browser.
- [ ] Run automated CI and review the resulting preview before considering this phase complete.


## M21 — Progressive dependency explorer

- [x] Show repository modules first, without rendering every file node at once.
- [x] Drill into nested folders/modules before listing files.
- [x] Show incoming and outgoing verified dependencies separately for a selected file.
- [x] Navigate to connected modules while retaining the original selected file context.
- [x] Filter the connected module view to files linked to the original selection.
- [x] Show direct and transitive potential impact using reverse verified-dependency traversal.
- [ ] Verify navigation, nested folders, cycles, large repositories and impact results in browser tests.


## M22 — Full Repository Graph

- [x] Keep M21 Progressive Explorer as the default focused navigation experience.
- [x] Add a separate full repository file-level graph showing all indexed source files and verified imports.
- [x] Group full-graph nodes into module lanes and provide directional SVG connections.
- [x] Highlight selected-file incoming/outgoing connections and provide an all-connections / selected-file-focus filter.
- [x] Make the full graph independently scrollable horizontally and vertically.
- [x] Fix connected-module navigation to use the destination module's canonical path.
- [ ] Verify dense graph readability and selection behaviour on desktop browsers.


## M23 — Local MCP agent intelligence (first implementation)

- [x] Add a local stdio MCP server using the official MCP TypeScript server SDK.
- [x] Reuse the existing Dart/Python symbol, dependency, and module-analysis functions.
- [x] Expose read-only tools for repository summary, search, symbol context, dependencies, impact, modules, and bounded file excerpts.
- [x] Add explicit repository-root configuration and an in-memory refresh workflow.
- [x] Document MCP client setup, tool semantics, evidence rules, and analysis limits.
- [x] Pass GitHub Actions unit tests, TypeScript check, and production build (M23 CI run #50706816784).
- [ ] Manually connect at least one MCP host and verify tool calls against a real repository.
- [ ] Evaluate persistent local indexing in a later phase.


## M24 — Multi-language MCP scanning and large repository capacity
- [x] Add JavaScript, TypeScript, Java, Go, and Rust source adapters alongside Dart/Python.
- [x] Extract first-pass declarations and import statements for the five additional languages.
- [x] Resolve selected local imports where the path/module convention is supported; keep unresolved imports separate.
- [x] Raise local MCP scan bounds to 20,000 files, 2 MiB per source file, 100 MiB total source text, and 50,000 symbols.
- [x] Automated CI passed: unit tests, TypeScript check, and production build (run #50714864065).
- [ ] End-to-end MCP host verification remains pending.
- [ ] Compiler-grade parsing and complete package-manifest intelligence remain out of scope.


## M25 — Function Intelligence & Call Graph MCP (implementation complete; review pending)
- [x] Build a separate function/method call graph from indexed source files across Dart, Python, JavaScript, TypeScript, Java, Go, and Rust.
- [x] Expose `get_function_call_graph` and `analyze_function_impact` over MCP.
- [x] Include source-line evidence, member-call candidate labels, and unresolved results for ambiguous or unindexed calls.
- [x] Preserve cross-file edge endpoints in bounded file/symbol-scoped graph results.
- [x] Keep function-level results separate from the main architecture graph to protect its visibility.
- [x] Add regression tests for direct/member calls, ambiguous and unindexed calls, Java method declarations, cross-file scope, and impact traversal.
- [x] Pass M25 integration CI: 106/106 tests, TypeScript check, production build, and MCP stdio protocol smoke test (run #50717584037).
- [ ] Manually connect an MCP host and verify tools against a real repository.
- [ ] Improve compiler-aware symbol resolution in later language-specific phases.

The current milestone exposes the detailed function graph through MCP. A dedicated in-app function graph view is a follow-up UI milestone.


## M24 review hardening (integrated into M25)
- [x] Fix JS/TS commented-import false positives and parent-relative path resolution
- [x] Support grouped Go imports, nested Go modules, and package-wide dependency edges
- [x] Resolve Java imports beneath Maven/Gradle source roots
- [x] Separate the 10,000-symbol browser persistence cap from the 50,000-symbol MCP cap
- [x] Bound symbol extraction during processing and use precomputed source line positions
- [x] M24 CI passed 98/98 tests, TypeScript check, and production build (run #50716350259)
- [x] Re-run full M25 CI after syncing the fixes (106/106 tests, TypeScript check, production build, and stdio protocol smoke test; run #50717584037)


## v0.2.0 release and deployment
- [x] Merge M25 multi-language MCP and function-call intelligence into main (PR #18)
- [x] Pass main-branch CI: 106/106 tests, TypeScript check, and production build (run #50717809369)
- [x] Deploy updated GitHub Pages site (run #50717809365)
- [x] Publish Windows x64 installer in GitHub Release v0.2.0 (run #50717809379)


## Responsive follow-up — tablet and mobile

- [x] Add a tablet/mobile breakpoint for Code Atlas import controls and repository status panels.
- [x] Prevent GitHub import fields and repository actions from forcing page-level horizontal overflow.
- [x] Keep full repository graph scrolling inside its own canvas.
- [x] Explain GitHub API 403/429 rate-limit failures and offer local folder import as a fallback.
- [ ] Manually verify on real Android/iOS devices and desktop browser emulation.


## Final verification — responsive v0.2.0 refresh

- [x] Merge responsive fix PR #19 after CI passed.
- [x] Pass main build, unit tests, TypeScript check, and production build (run #50799313357).
- [x] Deploy updated GitHub Pages site (run #50799313355).
- [x] Replace the existing v0.2.0 release/tag only after the Windows build and packaging passed (run #50799313259).
- [x] Verify the mobile page at a 390px viewport with no page-level horizontal overflow.
- [ ] Complete physical Android/iOS, keyboard, and screen-reader testing.


## M26 — Shared multilingual browser and MCP adapters (first implementation)

- [x] Move the five additional language adapters into a shared module at src/lib/languages/adapters.mjs.
- [x] Keep mcp-server/languageSupport.mjs as a compatibility re-export so MCP and browser use one implementation.
- [x] Expand browser repository indexing and GitHub import to Dart, Python, JavaScript, TypeScript, Java, Go, and Rust.
- [x] Connect additional-language symbol extraction and conservative verified import edges to the browser graph.
- [x] Parse first-pass dependency declarations from package.json, go.mod, Cargo.toml, Maven pom.xml, and Gradle files.
- [x] Add tests for seven-language indexing, declaration extraction, JS/TS relative imports, dependency manifests, and GitHub default-branch handling.
- [x] Pass CI: 113/113 tests, TypeScript check, and production build — run #50801791409.
- [ ] Manually import DevAtlas, a Flutter app, a Python project, a TypeScript repository, and representative Java/Go/Rust repositories in the browser.
- [ ] Review graph edge accuracy against real repositories; heuristic adapters are not compiler-grade.
- [ ] Add incremental cache support for the five additional languages in a later hardening pass.


The detailed sequence, privacy invariants, evidence rules, acceptance tests, and safety gates for M27–M30 are documented in [M27–M30 Implementation Plan](architecture/M27-M30-IMPLEMENTATION-PLAN.md). This design document does not mark any of these milestones as implemented.

## M27 — Full-stack cross-layer architecture graph (first slice implemented)

- [ ] Add a distinct full-stack graph view connecting frontend components/pages and client API calls to backend routes/controllers, services, database access, SQL/ORM operations, and serverless/edge functions.
- [ ] Add framework-aware route and API-client adapters, then trace backend service and data-access calls across supported languages.
- [ ] Identify SQL and ORM operations and map them to database tables/models/schema objects where source evidence is available.
- [ ] Inspect edge-function implementations and show their downstream service/database calls.
- [ ] Attach source-file paths and line ranges to every relationship; label edges verified, inferred, unresolved, or runtime-observed.
- [ ] Preserve existing file/module dependency and function-call views as separate graph levels.
- [ ] Add fixture repositories covering a frontend, API, backend service, SQL/database schema, and edge-function flow; test both valid and unresolved relationships.
- [ ] Document framework coverage and false-positive/false-negative limits before release.

## M28 — Optional local Git history and change timeline (first slice implemented)

See [M28 implementation and limits](architecture/M28-FIRST-SLICE.md).

- [x] Add opt-in manual capture of local commit metadata, changed paths, timestamps and reference observations.
- [ ] Add opt-in patch retention and continuous observation.
- [x] Add a searchable metadata-only timeline showing changed paths/status and commit timestamps.
- [x] Add MCP changed-path matching to the current cross-layer graph.
- [ ] Link historical symbols and provide downstream impact per commit.
- [x] Add configurable retention, storage limits, built-in excluded paths, export, and purge controls.
- [ ] Keep data local by default; add secret redaction and binary/large-file exclusions before patch storage.
- [ ] Distinguish locally observed commits from remote pushes; optionally reconcile fetched remote refs without claiming to capture every push event.
- [ ] Test repository switching, amended/rebased commits, detached HEAD, shallow clones, deleted branches, large diffs, and interrupted indexing.

## M29 — Optional GitHub authorization (first slice implemented; live verification pending)

See [M29 setup and limits](architecture/M29-FIRST-SLICE.md) for local device authorization, metadata graph export and MCP exposure.

- [ ] Add an explicit, revocable GitHub authorization flow for repository discovery and graph import, including user-authorized private repositories.
- [ ] Use least-privilege read access for graph import; do not request write scopes for read-only workflows.
- [ ] Store credentials in the OS secure credential store in desktop builds; never use localStorage or log tokens.
- [ ] Add account/repository selection, token expiry handling, disconnect/revocation, and clear privacy explanations.
- [ ] Preserve public unauthenticated repository import as a fallback.
- [ ] Complete security review and manual authorization/revocation tests before enabling the feature.

## M30 — Optional pre-push change-risk analysis (first slice implemented)

- [x] Add opt-in manual dry-run using immutable local outgoing commit trees and bounded graph traversal. See [M30 guide](architecture/M30-FIRST-SLICE.md).
- [ ] Add reviewed hook integration only after dry-run stability.
- [ ] Identify potentially affected frontend, API, backend, database, and edge-function nodes.
- [x] Show static evidence, confidence, unresolved counts, commit identity, partial warnings and affected paths in a local report viewer.
- [x] Default to advisory output and fail open when analysis is unavailable or partial. No stale working-tree graph is used.
- [ ] Any future blocking requires separate explicit opt-in.
- [ ] Never rewrite commits or source files; never describe a potential impact as a guaranteed error.
- [ ] Benchmark hook latency and add tests for multi-commit pushes, force-pushes, branch deletion, and missing local graph data.


## M31 — Unified MCP intelligence layer for IDEs (named tool implementation complete; broader integration ongoing)

- [x] Add the first transport-independent, versioned analysis/evidence contract and a shared feature-access policy module; existing analyzer refactoring remains open.
- [ ] Define and adopt a complete shared analysis API used by browser, desktop, and MCP interfaces without changing existing behaviour.
- [x] Define the initial versioned evidence envelope with repository-relative paths, line ranges, analysis methods, and verified/inferred/unresolved/runtime-observed statuses.
- [ ] Migrate existing and new MCP tool outputs incrementally to bounded shared schemas while preserving backwards compatibility.
- [x] Preserve existing MCP tools and expose cross-layer tracing, data-flow explanation, API/backend mapping, SQL impact, and edge-function context as new read-only tools.
- [x] Add optional Git timeline, commit diff summary, architecture snapshot comparison, and pre-push risk tools after local Git history and cross-layer graph foundations are implemented.
- [ ] Add GitHub repository discovery/import tools only after least-privilege authorization and secure credential storage are complete.
- [ ] Verify compatibility with multiple MCP clients/IDEs, including cancellation, bounded output, stale-index handling, and error reporting.
- [x] Establish no-mandatory-sign-in policy for local core features, with explicit opt-in for local Git history/pre-push blocking and provider authorization only for private GitHub access.
- [x] Keep new tools read-only by default; separately permission any future write or push-blocking action.
- [x] Add end-to-end fixtures spanning UI → API → backend → database/edge function and tests for unresolved/dynamic paths.

Registered M31 tool names (bounded initial implementations): `trace_frontend_to_database`, `explain_data_flow`, `get_api_backend_mapping`, `analyze_sql_impact`, `get_edge_function_context`, `get_git_change_timeline`, `get_commit_diff_summary`, `analyze_push_risk`, `get_cross_layer_impact`, and `compare_architecture_snapshots`.

Research references: CodeQL, OpenGrok, Gource, Semgrep, and Backstage. No code or dependency is adopted by this roadmap entry. Review license, provenance, maintenance, security, and integration cost before reuse.

