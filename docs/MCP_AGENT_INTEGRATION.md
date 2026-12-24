# DevAtlas MCP agent integration

DevAtlas exposes a local, read-only MCP server so compatible AI coding clients can query a repository index without scraping the browser UI.

## How it works

1. An MCP host launches `mcp-server/server.mjs` as a local child process.
2. The process scans only the repository directory passed as its argument.
3. DevAtlas reuses its Dart/Python analysis and adds lightweight adapters for JavaScript, TypeScript, Java, Go, and Rust.
4. A separate function-call analysis builds function/method relationships from indexed source text without adding function nodes to the main architecture graph.
5. The MCP server exposes structured tools over standard input/output (stdio).
6. The agent can search the index, inspect evidence, and request bounded source excerpts.

The web app's browser `localStorage` index is not shared with this process. The MCP server creates its own in-memory index from the configured local checkout.

## Start the server

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run mcp:start -- /absolute/path/to/repository
```

The repository path must be absolute. The server performs an initial scan before connecting to the MCP host. It writes its startup message to stderr so stdout remains reserved for MCP protocol messages.

After source files change, call `refresh_repository_index` to rebuild the in-memory snapshot.

## Client configuration

A generic MCP configuration uses a command and argument list:

```json
{
  "mcpServers": {
    "devatlas": {
      "command": "node",
      "args": [
        "C:/work/dev-atlas/mcp-server/server.mjs",
        "C:/work/my-repository"
      ]
    }
  }
}
```

Replace the example paths with the actual DevAtlas checkout and repository paths on the same computer. Restart the MCP client after changing its configuration. Configuration-file locations differ between MCP clients; follow the host application's current instructions.

## Tool reference (27 registered tools)

| Tool | Input | Result |
|---|---|---|
| `get_intelligence_capabilities` | none | Versioned shared-intelligence capability manifest, evidence vocabulary, and sign-in/consent policy |
| `get_full_stack_architecture` | optional `limit` (1–2000) | Inferred cross-layer relationships from the configured local snapshot; bounded nodes, edges, and unresolved results |
| `get_git_change_timeline` | optional source (live/stored), limit (1–25) | Opt-in local commit metadata and observed refs; no remote push verification |
| `get_git_commit_context` | commit_id | Match changed paths from the latest history query against current M27 architecture nodes |
| `analyze_push_risk` | full old/new commit hashes | Opt-in local dry-run; immutable commit graph and bounded advisory impact, never pushes or blocks |
| `get_authorized_github_graph` | optional limit (1–200) | Read an explicitly configured authorized metadata graph; no credentials, network or arbitrary paths |
| `list_backend_providers` | none | Optional provider metadata capabilities and consent policy; no credentials |
| `evaluate_backend_connection` | provider, project_ref, enabled, explicit_consent, credential_available | Local readiness check only; no network request or raw credentials |
| `get_repository_summary` | none | Repository identity, index coverage, counts, limitations |
| `refresh_repository_index` | none | Rebuild the local in-memory index |
| `search_code` | `query`, optional `limit` | Matching indexed paths and symbols |
| `get_symbol_context` | `symbol_name`, optional `file_path` | Symbol declaration and file-level incoming/outgoing dependencies |
| `get_function_call_graph` | optional `file_path`, `symbol_id`, `limit` | Separate function/method call graph with source-line evidence |
| `analyze_function_impact` | `symbol_id`, optional `max_depth` | Direct and transitive potential callers of a function/method |
| `get_dependencies` | `file_path` | Verified incoming/outgoing and unresolved imports |
| `analyze_impact` | `file_path`, optional `max_depth` | Direct and transitive potential dependants |
| `list_modules` | none | Module list and cross-module relationships |
| `get_module` | `module_id` | Module files and relationships |
| `get_file` | `file_path`, optional line range | A source excerpt of at most 200 lines |

| `trace_frontend_to_database` | node_id or file_path; optional max_depth, limit | Candidate client → route/Edge Function → handler/service → SQL paths |
| `explain_data_flow` | node_id or file_path; optional target_node_id, max_depth, limit | Ordered candidate steps and downstream context, with evidence |
| `get_api_backend_mapping` | optional file_path, limit | Literal HTTP calls, route/handler candidates and unmatched calls |
| `analyze_sql_impact` | table_name; optional max_depth, limit | Potential upstream/downstream context for a single declared SQL table |
| `get_edge_function_context` | function_name; optional max_depth, limit | Local Edge Function invocations, entry handlers and data references |
| `get_commit_diff_summary` | commit_id; optional limit | Opt-in first-parent/root path/status metadata; no patch bodies |
| `get_cross_layer_impact` | node_id or file_path; optional max_depth, limit | Potential upstream affected nodes and downstream context |
| `compare_architecture_snapshots` | old_commit, new_commit; optional limit | Opt-in immutable local commit architecture and verified import comparison |

## Shared intelligence contract and access policy

The first shared contract is implemented in `src/lib/intelligence/contracts.mjs`. It provides versioned analysis envelopes and validated evidence records with repository-relative paths, line ranges, methods, and one of four statuses: `verified`, `inferred`, `unresolved`, or `runtime-observed`. Existing tools retain their current payload shapes for compatibility; migration to the envelope is incremental.

`get_intelligence_capabilities` exposes the current policy to MCP clients. DevAtlas sign-in is not required for local repository analysis, local MCP tools, or public GitHub import. Private GitHub access requires explicit GitHub provider authorization only when requested. Optional cloud sync may require a DevAtlas account. Local Git history and pre-push blocking require explicit opt-in. See [M31 shared intelligence contract](architecture/M31-INTELLIGENCE-CONTRACT.md).

## Evidence semantics

- A verified edge comes from an explicit import/export/part directive that resolves to another indexed source file.
- Unresolved imports are returned separately and must not be described as verified internal dependencies.
- `analyze_impact` traverses reverse verified imports. It reports potential dependants, not guaranteed runtime breakage.
- Function call edges are emitted only when a call name has one indexed function/method candidate. They are labelled `unique-name-candidate`, meaning a unique static-name match, not proof of runtime dispatch.
- Member calls are labelled `method-call-candidate`. Ambiguous same-name calls and calls without an indexed target are returned as unresolved rather than drawn as verified edges.
- When a graph is scoped to a file or symbol, connected nodes from other files are retained so cross-file calls remain visible.
- `analyze_function_impact` traverses incoming function-call candidates and reports potential callers, not guaranteed runtime breakage.
- Function-level results are exposed through separate MCP tools and do not alter the main architecture graph's visibility.
- `get_symbol_context` continues to provide file-level dependency context.
- External package declarations come from supported manifests and do not prove installation or runtime use.

## Scope and limits

- Dart, Python, JavaScript, TypeScript, Java, Go, and Rust source files. Browser and MCP analysis share the modular adapter registry in src/lib/languages/adapters.mjs; mcp-server/languageSupport.mjs remains a compatibility re-export for MCP consumers. JS/TS relative paths are normalized and commented-out imports are ignored. Java resolution includes detected Maven/Gradle `src/main/java` and `src/test/java` roots. Go grouped imports and nested `go.mod` roots are supported; imports resolve to all indexed Go files in the target package. Rust support remains first-pass and module-layout dependent.
- JS/TS multiline import declarations, Java wildcard imports, complex Go build constraints, and Rust `use` trees are not fully parsed; unresolved cases remain separate rather than being promoted to verified edges.
- Up to 20,000 supported source/manifest files per scan.
- Source read limits: 2 MiB per file and 100 MiB total per scan.
- Up to 50,000 extracted symbols in the MCP process. The browser-persisted symbol index keeps a separate 10,000-symbol limit to avoid localStorage quota failures. Browser imports are capped at 5,000 files and 100 MiB total source text; Dart/Python metadata uses incremental caching, while the additional language adapters are re-analysed on each browser import.
- Manifest files larger than 2 MiB are skipped. First-pass package inventory parsing supports package.json, go.mod, Cargo.toml, Maven pom.xml, and Gradle dependency declarations, in addition to Dart/Python manifests. Complex workspace inheritance, version catalogs, and conditional dependency sections may be missed.
- Parsing and resolution are first-pass heuristics, not compiler-grade analysis.
- The scan is a snapshot; refresh it after edits.
- The server does not follow directory symlinks, execute project code, modify repository files, or scan outside the configured root.
- Source text is read locally and is not uploaded by DevAtlas.

## Inspect with MCP Inspector

```bash
npm run mcp:inspect -- /absolute/path/to/repository
```

The inspector is an optional development utility; it is not required for normal MCP client use.


## Automated protocol smoke test

The Node test suite starts the MCP server as a child process against a temporary repository, performs the MCP initialize handshake, checks all 27 registered tools, invokes the new cross-layer and commit query endpoints (including opt-in denial), and calls `get_file` to confirm that an indexed source excerpt is returned. This verifies the stdio protocol path in CI; host-specific configuration still needs a manual check in the target MCP client.


## Implementation sequence and safety gates

The implemented first M27 slice is described in [M27 first slice](architecture/M27-FIRST-SLICE.md). The M28 opt-in history setup and limits are in [M28 first slice](architecture/M28-FIRST-SLICE.md). Set DEVATLAS_GIT_HISTORY=1 in the local MCP process environment to enable history queries, and configure DEVATLAS_GIT_HISTORY_STORE only for saved snapshot queries. See [M29 optional authorization](architecture/M29-FIRST-SLICE.md) for the local GitHub App device flow and opt-in snapshot query. The broader design and acceptance criteria for the next cross-layer and Git milestones are in [M27–M30 Implementation Plan](architecture/M27-M30-IMPLEMENTATION-PLAN.md). The plan preserves local MCP access without a DevAtlas account and requires evidence-backed, bounded, read-only analysis by default.

## M31 cross-layer and commit intelligence

All ten named M31 roadmap tools are now registered (eight added in M31; timeline and push advisory already existed). Call `get_intelligence_capabilities` or MCP `tools/list` to discover the 27 tools.

Cross-layer queries use the full cached bounded snapshot, not a truncated display response. Select exactly one current `node_id` (from the architecture graph) or exact repository-relative `file_path` where required. The trace and explanation tools accept at most 30 paths; other query limits are 1–100, and traversal depth is 1–12. Read the `data.truncated`, `data.sourcePartial`, unresolved entries, coverage and evidence fields. An empty path is not proof that a relationship does not exist. Refresh after source changes.

Commit queries require full nonzero local commit hashes and explicit `DEVATLAS_GIT_HISTORY=1` in the owner-controlled process environment. Snapshot comparison includes verified local file imports and inferred cross-layer relationships; it does not check out commits, fetch objects, write Git data, or expose patch bodies. See [M31 intelligence contract](architecture/M31-INTELLIGENCE-CONTRACT.md).

Current coverage is bounded lexical analysis: JS/TS literal fetch/axios, Express-style routes and simple named handlers/services; simple literal SDK table and Edge Function calls (including Dart), conventional Supabase function entries, and SQL CREATE TABLE declarations. Unsupported/dynamic constructs may remain unresolved. No remote runtime observation, broad framework-level tracing, live GitHub discovery/import through MCP, or automatic Git hooks are claimed. GitHub authorization and optional backend metadata remain separate consented workflows.

### M30 pre-push advisory

Set `DEVATLAS_PRE_PUSH_ADVISORY=1` only in an owner-configured local MCP process. Call `analyze_push_risk` with `old_commit` and `new_commit`. Treat upstream results as potential impact, downstream as context, and partial/unavailable as no basis for a push decision. No remote contact, hook installation, blocking or source rewrite. See [M30 guide](architecture/M30-FIRST-SLICE.md).

## Guided client configuration

Open Connections → Connect AI agents (MCP). Install the pinned terminal archive using the copyable command (Node.js 22+ and npm), choose your local checkout and installed CLI entry, select VS Code, Cursor or Claude Desktop, and copy the generated JSON. Windows detects the default npm global CLI path and offers native path pickers; custom npm prefixes can be selected manually. Merge the server entry into your existing configuration without overwriting other entries. Reopen the client. The optional exported graph snapshot uses explicit opt-in environment variables; no saved authorization is exposed. The wizard generates configuration only; it does not install software, edit client settings or connect to a model provider.
