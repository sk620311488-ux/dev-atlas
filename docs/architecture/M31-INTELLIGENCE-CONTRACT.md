# M31 — Shared intelligence and MCP query contract

The local stdio server exposes 27 tools, including all ten named M31 roadmap tools. Six new cross-layer queries reuse the transport-independent analyzer in `src/lib/intelligence/fullStackArchitecture.mjs` and query service in `architectureQueries.mjs`. The server retains the complete bounded graph in memory and invalidates it when the repository index refreshes. The browser Full-stack Atlas uses the same analyzer; its UI is not a remote MCP host.

## Evidence and access

New queries return schemaVersion 1, kind, generatedAt, data, evidence and limitations. Evidence contains repository-relative path, lineStart, lineEnd, method and status. Verified means an explicit resolved file import or observed Git metadata, not runtime correctness. Inferred means a static candidate; unresolved means insufficient/ambiguous evidence. Runtime-observed is reserved for actual observations (not implemented here). Existing tools keep their previous result shapes.

| Query class | Consent and data |
|---|---|
| Local architecture | No sign-in. Exact repository-relative file path or current node ID. Never accepts source or credentials. |
| Local commit metadata/comparison | Owner sets DEVATLAS_GIT_HISTORY=1. Full nonzero local commit hashes only. No remote access or write. |
| Pre-push advisory | Separate DEVATLAS_PRE_PUSH_ADVISORY=1. Advisory only. |
| Authorized GitHub graph | Separate configured local snapshot and explicit opt-in; no raw token in MCP arguments. |
| Backend readiness | Metadata/readiness only; consented provider workflows are separate. |

Call get_intelligence_capabilities for the manifest and registered names. Call get_full_stack_architecture and then select a current node ID or exact file path. Use refresh_repository_index after edits.

## Cross-layer queries

- trace_frontend_to_database returns bounded shortest candidate paths from literal API/Edge Function/database client calls to SQL declarations.
- explain_data_flow returns ordered paths and downstream context, optionally to a selected target node.
- get_api_backend_mapping maps literal HTTP method/path calls to unique route and handler candidates.
- analyze_sql_impact matches a declared literal table (schema-qualified names disambiguate); multiple matches are reported without merging them.
- get_edge_function_context matches a local conventional Supabase function entry, not the deployed function.
- get_cross_layer_impact returns upstream potential dependants and downstream context with separate directions.

Depth is 1–12; trace/explanation return at most 30 paths; other result limits are 1–100. Traversal visits at most 2,000 nodes, with bounded graph and unresolved results. Inspect data.truncated and data.sourcePartial before relying on missing relationships. Static graph limits, unsupported syntax, missing files and ambiguity can create incomplete results.

## Local Git queries

get_commit_diff_summary compares one immutable commit to its first parent, or compares a root commit to the empty tree. It returns observed path/status counts, not source patches. A missing parent or incomplete output is flagged.

compare_architecture_snapshots compares two explicit locally available commits. It examines at most 200 eligible files per tree and bounded source bytes/time using the existing pre-push reader; sensitive paths and symlinks are excluded. It compares inferred architecture nodes and relationships and verified imports, preserving occurrence counts; line shifts alone do not create changes, but renames do. Partial results are observed differences only. No Git checkout, push, hook, remote request, or project execution.

## Supported first-pass syntax

Literal root-relative JS/TS fetch/axios calls; Express-style routes; simple named handlers/services and explicit relative imports; literal Supabase SDK function/table calls (including Dart); conventional supabase/functions/name/index.ts or JS with simple serve/Deno.serve handlers; simple literal SQL calls and SQL CREATE TABLE declarations. No compiler/type resolution, actual query execution, dynamic dispatch, general framework or Firebase runtime tracing. Secure live GitHub discovery/import via MCP and multi-client manual host verification remain open.

See [setup and 27-tool reference](../MCP_AGENT_INTEGRATION.md).
