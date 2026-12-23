# M27–M30 Implementation Plan

**Status:** Design and acceptance baseline. M27–M30 are not implemented by this document. Deliver each milestone on a separate feature branch and merge only after its own verification gates pass.

## Product invariants

1. **No mandatory DevAtlas sign-in.** Local repository import, local analysis, visual exploration, local MCP, and public GitHub import remain usable without a DevAtlas account.
2. **Local-first by default.** Source, Git history, patches, and analysis stay on the user's machine unless the user explicitly chooses sharing or sync.
3. **Read-only by default.** Analysis does not modify source, commits, branches, remotes, or push behaviour. Write actions need separate explicit permission.
4. **Evidence before claims.** Every relationship carries source paths/line ranges where available and a status: `verified`, `inferred`, `unresolved`, or `runtime-observed`. Static analysis is not runtime proof.
5. **Preserve existing workflows and MCP schemas.** Existing workspace, Code Atlas graph views, dependency tools, and function-call tools remain backward compatible.
6. **Bounded and recoverable.** Enforce file, byte, graph, result, and time limits. Unsupported or malformed input must not corrupt workspace data.
7. **No silent changes.** No source rewriting, commit rewriting, automatic pushing, or silent hook installation.

## Delivery order

| Order | Milestone | Dependency |
|---|---|---|
| 1 | M27 — Full-stack architecture graph | Establishes cross-layer evidence for later impact analysis. |
| 2 | M28 — Local Git history | Connects commit/change snapshots to M27 graph context. |
| 3 | M29 — GitHub authorization | Optional private-repository access; local/public workflows remain independent. |
| 4 | M30 — Pre-push risk analysis | Uses M27 graph evidence and M28 outgoing-commit data. |

M29 can be developed independently after M27, but must never become a prerequisite for local features.

## M27 — Full-stack cross-layer architecture graph

### Goal
Add a separate, progressively navigable graph tracing source-supported relationships from frontend/UI code through client API calls, backend routes/controllers, services, data access, SQL/ORM objects, and serverless/edge functions.

### Architecture
- Add a transport-independent cross-layer analyzer under the shared intelligence layer. Keep parsing/adapters separate from browser UI and MCP transport.
- Reuse the existing language adapter registry and repository index. Add framework-specific adapters incrementally; do not assume universal routing conventions.
- Model typed nodes for UI components/pages, API clients/endpoints, backend routes/controllers, services, data-access functions, database objects, and edge/serverless functions.
- Model typed edges for renders/uses, request-to-route, route-to-handler, handler-to-service, service-to-data-access, query-to-database-object, and invokes-edge-function.
- Each edge carries source evidence, analysis method, status, and a concise explanation.
- Keep this view separate from file dependency and function-call graphs. Navigate between levels instead of rendering every node at once.
- Bound graph queries and progressive expansion.

### Conservative resolution
- Mark an edge `verified` only when an explicit, statically supported construct resolves to an indexed target.
- Framework conventions, dependency injection, ambiguous calls, string-based SQL, and inferred route registration remain `inferred` or `unresolved`.
- Never guess dynamic dispatch, reflection, runtime-generated SQL, environment-dependent routing, or external service internals.
- A model name alone does not prove a physical database table. Require schema, ORM metadata, or query evidence.
- Distinguish a confirmed local edge-function reference from a remote URL or unknown deployment target.

### First vertical slice
Choose one representative stack and prove a small end-to-end path before broadening support: (1) frontend API client call, (2) matching backend route/handler, (3) service/data-access call, (4) SQL/ORM operation, (5) database schema/model object, and (6) edge-function invocation only if the fixture contains an explicit reference. Do not claim framework coverage without a fixture and regression test per adapter.

### Acceptance gates
- Fixture-backed positive and negative tests for every edge type.
- Cover ambiguous routes, duplicate handler names, missing targets, dynamic calls, generated files, and unresolved SQL.
- Verify evidence paths and line ranges against fixture source.
- Existing graph and MCP regression suites pass unchanged.
- Desktop/mobile graph remains usable with bounded rendering.
- Manual smoke test against a real mixed-layer repository before release.

## M28 — Optional local Git history and change timeline

### Goal
Provide an explicitly enabled, local-only timeline of repository changes and connect changed paths to graph context.

### Design
- Start with a read-only local Git metadata adapter. Do not mutate refs or the working tree.
- Record repository identity, commit hash, parent hashes, author/committer timestamps, subject, changed paths, and change status.
- Store diffs/patches only when the user enables patch retention; metadata-only mode is available.
- Keep Git history separate from browser localStorage, using an explicit local data directory/desktop storage adapter.
- Add retention age/count/size limits, excluded-path patterns, binary/large-file exclusions, export, and purge.
- Redact likely secrets from retained patch text.
- Label locally observed history accurately: a local clone does not necessarily reveal every remote push.
- Handle amend/rebase, detached HEAD, shallow clones, branch deletion, repository switching, and interrupted scans.

### Acceptance gates
- Fixtures for ordinary commits, merges, amend/rebase, deleted/renamed paths, binary/large files, shallow history, and detached HEAD.
- Prove opt-in is required and purge removes retained DevAtlas records.
- Scanner invokes no Git write command.
- Enforce storage and retention caps.
- No history upload by default and no account requirement.

## M29 — Optional GitHub authorization

### Goal
Allow GitHub authorization only when a user chooses private-repository discovery/import; preserve public unauthenticated import.

### Design and security
- Select a supported desktop/browser authorization mechanism and document the OAuth/device flow and callback threat model before implementation.
- Request least-privilege read-only repository access; no write scopes for indexing.
- Never put tokens in localStorage, source files, logs, telemetry, crash reports, or MCP output.
- Desktop credentials use the OS secure credential store. Browser persistence requires a reviewed secure flow; if safe storage cannot be guaranteed, do not persist credentials.
- Show account, target repository, requested permissions, and reason for access.
- Support disconnect/revocation, expiry, denied authorization, rate limits, and account switching.
- Private GitHub access is separate from DevAtlas account sign-in. Do not create an app-account requirement.
- MCP must not receive raw credentials; only a narrowly scoped repository handle through an explicitly configured secure integration.

### Acceptance gates
- Review scopes, redirect/callback validation, state/CSRF protection, token storage/redaction, and revocation.
- Test denied, expired, revoked, and insufficient-scope states.
- Manually verify authorization and revocation in supported environments.
- Public import works without authorization; local workflows work offline and without an account.

## M30 — Optional pre-push change-risk analysis

### Goal
Provide a local advisory report for outgoing commits by comparing changed paths with the latest M27 graph and M28 history.

### Design
- Start with a manually invoked dry-run command. Add a Git pre-push hook only after dry-run stability and separate review.
- Identify outgoing commits and changed paths without modifying commits, refs, remotes, or source.
- Map changed paths to graph nodes and traverse only evidence-backed relationships within explicit bounds.
- Report potentially affected UI, API, backend, database, and edge-function nodes with evidence, confidence/status, unresolved relationships, and graph freshness.
- Default to advisory and fail-open if analysis is unavailable, stale, or exceeds limits.
- Blocking is disabled by default and may be enabled only through an explicit user setting after clear preview. Never install a hook silently.
- Support multi-commit pushes, force-pushes, branch deletion, missing graph data, stale snapshots, and partial analysis.

### Acceptance gates
- Tests for single/multiple commits, force-push, deleted refs, renamed/deleted files, stale graph, and unavailable data.
- Prove no commit/source rewrite and no network push is initiated by the analyzer.
- Benchmark small, medium, and large fixture repositories.
- Test fail-open behaviour.
- Manually verify hook install, disable, and uninstall before enabling hook integration.

## Cross-milestone quality gates

Every milestone uses its own feature branch and PR; includes focused unit and fixture integration tests; passes the full existing test suite, TypeScript check, and production build; receives proportionate code/security review; updates user-facing docs with implemented vs planned scope clearly separated; preserves no-mandatory-sign-in; and passes manual smoke testing where UI, Git, OAuth, or hook behaviour is involved. Merge only when CI is green and the reviewed PR head has not changed.

## Current implementation boundary

M31 provides the shared intelligence/evidence contract, access-policy module and all ten named roadmap MCP tools; see [M31 intelligence contract](M31-INTELLIGENCE-CONTRACT.md). M27–M30 have incremental first slices documented in their respective guides; these designs are still broader than implemented features. Live provider validation, advanced history, runtime analysis, and hook integration remain future work.

