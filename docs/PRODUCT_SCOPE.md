# Product Scope

## 1. Product statement

DevAtlas is a local-first visual workspace for developers to organise projects, understand the technologies used by each project, keep related technical notes, and plan project milestones.

It is not an IDE, Git hosting platform, cloud provider, or replacement for a full task manager.

## 2. Intended users

- Students learning software development.
- Indie developers managing multiple projects.
- Freelancers working across client projects.
- Developers who want a compact overview of their projects and technology choices.

## 3. Problem to solve

Development context is spread across repositories, project folders, technology lists, milestones, and personal notes. DevAtlas aims to connect these pieces in one understandable workspace without requiring an AI service or hosted backend.

## 4. Current implemented experience

- **Project Hub:** create, edit, delete, search, and view project records.
- **Workspace backup:** export and validated restore of projects, Knowledge Library notes, and Timeline milestones using versioned JSON. Legacy project-only version 1 backups remain supported.
- **Atlas Graph:** read-only SVG view connecting projects to listed technologies.
- **Knowledge Library:** create, edit, delete, and search technical notes linked to projects.
- **Technology Tracker:** searchable inventory of technologies and the projects using them.
- **Timeline:** create, edit, delete, search, and chronologically view project milestones.
- **Storage Health:** read-only inspection of project, note, and milestone storage, with backup-first recovery guidance.
- **Mobile navigation:** accessible menu control reveals the workspace destinations on small screens and closes after a destination is selected.

The graph maps project-to-technology relationships. It does not support arbitrary architecture nodes, custom edges, or saved graph layouts.

## 5. MVP requirements and boundaries

### 5.1 Project Hub
- Create projects with a name, description, status, and technology list.
- View, search, edit, and delete projects.
- Preserve project identity when editing and confirm before deleting.
- Store project records in browser local storage.
- Use starter examples only when storage confirms a new workspace.

### 5.2 Workspace backup and restore
- Export projects, notes, and milestones together as version 2 JSON.
- Validate app identity, schema version, timestamps, all collection records, collection limits, and duplicate IDs.
- Limit imports to 5 MB and ask before replacing the complete workspace. Version 1 imports replace projects only and preserve current notes and milestones.
- Preserve intentionally empty collections during restore.
- Write the collections as a recoverable operation and attempt rollback if a storage write fails.

### 5.3 Atlas Graph
- Derive project and technology nodes from Project Hub data.
- Draw connections from projects to their listed technologies.
- Highlight connections when a project is selected.
- Keep the first version read-only and avoid a graph dependency.

### 5.4 Knowledge Library
- Create, edit, delete, and search notes by title and content.
- Link notes to existing projects.
- Keep notes if a linked project is deleted and label them as unlinked.
- Store notes separately and warn when persistence fails.

### 5.5 Technology Tracker
- Derive a unique inventory from project technology lists.
- Group names case-insensitively and show which projects use each technology.
- Provide basic category labels and search.

### 5.6 Timeline
- Create milestones linked to a project, with a title, target date, and optional description.
- Edit and delete milestones.
- Display milestones in chronological order and allow search.
- Preserve milestones if a project is deleted, labelling them as unlinked.
- Store milestones locally and warn when storage cannot be read or written.
- Include milestones in version 2 combined workspace backups.

### 5.7 Storage Health
- Inspect project, note, and milestone collections without mutating stored data.
- Distinguish empty, healthy, partially invalid, malformed, and unavailable storage.
- Show record counts when they can be determined.
- Recommend exporting readable data before attempting backup restoration.

### 5.8 Mobile navigation
- Provide a visible menu toggle at the mobile breakpoint.
- Expose every workspace destination, including Atlas Graph and Storage Health.
- Announce the menu's expanded/collapsed state and close it after navigation.

## 6. Explicitly out of scope for the first web prototype

- AI assistant or AI-generated architecture.
- Team collaboration and real-time multiplayer.
- Account system, cloud sync, or hosted backend.
- Billing, subscriptions, or advertisements.
- Automatic full-codebase indexing.
- Full API client comparable to Postman.
- Environment-variable or secret management.
- Plugin marketplace or native mobile application.

Desktop packaging and SQLite are later evaluation items, not current MVP requirements.

## 7. Non-functional requirements

- Clear, beginner-friendly interface.
- Keep dependencies limited.
- Avoid silently overwriting user data when storage is unavailable.
- Keep data exportable.
- Explain errors in a way that helps users recover.
- Consider keyboard access and responsive layouts.
- Never commit secrets, tokens, or personal data.

## 9. Proposed future capabilities — not implemented

These items are a product direction only. They must not be described as current functionality until the implementation, tests, privacy review, and manual verification are complete.

### 9.1 Cross-layer full-stack architecture graph

- Add an optional graph view that connects frontend components/pages and client API calls to backend routes/controllers, services, data-access layers, database models/tables, SQL operations, and serverless/edge functions.
- Reuse the existing seven-language analysis adapters where possible, then add framework- and ecosystem-specific adapters for route registration, API clients, ORM/query builders, SQL, database schemas, and edge-function platforms.
- Trace a relationship only when source evidence can be cited. Label relationships as verified, inferred, unresolved, or runtime-observed; do not turn naming similarity into a verified edge.
- Selecting a frontend action should allow navigation through its API and backend call chain to the database operation or edge function, with file paths and line ranges at each step.
- Show what a database/edge function does by inspecting its implementation and downstream calls, not by guessing from its name.
- Keep the existing file dependency graph and function call graph available as separate levels/views so the full-stack graph does not overwhelm the canvas.

### 9.2 Optional local Git change timeline

- With explicit user opt-in, a local companion process may observe local Git commits and store commit ID, branch, author identity as recorded by Git, timestamp, changed paths, and patch/diff content in a local database.
- Provide a searchable timeline answering which files changed, what changed, and when; connect each change to affected graph nodes and potential downstream impact.
- Make retention duration, maximum storage, excluded paths, and purge/export controls user-configurable.
- Never collect uncommitted work by default, upload diffs, or capture secrets. Add secret redaction and binary/large-file exclusions before storing patches.
- Explain that a commit timeline reflects Git history visible to the local checkout; it is not a guaranteed record of every remote push unless remote refs are also fetched and reconciled.

### 9.3 Optional GitHub account authorization

- Offer an explicit GitHub authorization flow for repository discovery and graph import, including private repositories the user is permitted to access.
- Request least-privilege read scopes for the initial graph-import feature; do not request repository write permission unless a separately specified feature truly requires it.
- Store credentials in the operating system's secure credential store in desktop builds; never place tokens in localStorage, source files, logs, screenshots, or exported project backups.
- Support revocation, disconnect, token expiry, and clear account/repository selection. Public unauthenticated import remains available.

### 9.4 Optional pre-push change-risk analysis

- Provide an opt-in local Git pre-push integration that analyses outgoing commits against the latest available cross-layer graph.
- Flag potentially affected UI components, API routes, backend services, SQL/database objects, and edge functions, with evidence and confidence labels.
- Report missing or stale graph coverage and unresolved relationships rather than claiming a clean bill of health.
- Default to advisory warnings. Never modify commits, rewrite source, or block pushes unless the user explicitly enables a configurable blocking policy.
- Clearly distinguish potential risk from a proven defect; static analysis cannot guarantee that a push will or will not cause runtime errors.

## 10. Future non-functional requirements

- Local Git history must be opt-in, inspectable, exportable, and deletable by the user.
- GitHub authorization must use least privilege and support revocation.
- Source, diffs, SQL text, credentials, and private repository content must not be sent to third parties without explicit informed consent.
- Graph edges must include provenance: source path, line range, analysis method, and confidence/status.
- Large monorepos and polyglot repositories need bounded scans, incremental indexing, and clear coverage reports.
- Pre-push checks must be fast, cancellable, and fail open by default when analysis is unavailable or stale.

## 11. Definition of a verified release

A release requires browser checks for create/edit/delete/search, backup/restore, note persistence, graph selection, technology search, milestone management, Storage Health states, responsive navigation, and keyboard interactions. Screen-reader behaviour should be reviewed. Known limitations must be documented before release.


## 12. Unified MCP intelligence for IDEs and coding agents (proposed; not implemented)

DevAtlas should expose its analysis capabilities through a consistent MCP interface for compatible IDEs and coding agents. Browser, desktop, and MCP interfaces should call a shared analysis engine.

Proposed capability groups: architecture intelligence; full-stack frontend/API/backend/database/edge-function tracing; data-flow intelligence; optional local Git history; pre-push change-risk analysis; and authorized GitHub repository discovery/import.

Candidate future MCP tools (design placeholders, not current registered tools):
- `trace_frontend_to_database` — trace a UI action/API call through backend and data-access layers to database operations or edge functions.
- `explain_data_flow` — describe where a value originates, how it is transformed, and where it is returned or persisted.
- `get_api_backend_mapping` — map API routes and client calls to handlers and downstream services.
- `analyze_sql_impact` — map SQL/ORM/schema changes to potentially affected callers and application layers.
- `get_edge_function_context` — inspect an edge/serverless function and downstream calls.
- `get_git_change_timeline` — query locally retained commit and file-change history.
- `get_commit_diff_summary` — summarize a commit's changed paths and diff metadata.
- `analyze_push_risk` — report potential impact of outgoing commits before push.
- `get_cross_layer_impact` — trace potential impact across frontend, API, backend, and data layers.
- `compare_architecture_snapshots` — compare graph snapshots across commits or revisions.

Keep analysis logic independent of MCP transport. Return bounded structured results with evidence paths, line ranges, analysis method, and confidence/status labels. Preserve existing tools and graph views. New tools should be read-only by default; GitHub writes, Git hook installation, and push blocking require separately scoped permission and explicit user action. Static analysis must distinguish verified relationships from inferred candidates and unresolved dynamic behaviour.

Potential research references include CodeQL, OpenGrok, Gource, Semgrep, and Backstage. They are inspiration/research candidates, not bundled dependencies or copied code. Review license, provenance, maintenance, security posture, dependency footprint, and compatibility before adoption. Prefer isolated adapters or integrations over wholesale repository merges.
