# M31 — Shared intelligence contract and access policy

**Status:** First implementation slice. The full unified analysis engine and cross-layer analyzers remain future work.

## Shared analysis contract

The first transport-independent contract lives in `src/lib/intelligence/contracts.mjs` and is intentionally dependency-free.

- `createEvidenceRecord` validates repository-relative source paths, positive line ranges, an explicit analysis method, and a closed evidence-status vocabulary.
- `createAnalysisEnvelope` wraps data in a versioned result with a stable kind, generation timestamp, evidence list, and limitations.
- Schema version 1 is additive groundwork; existing MCP tool payloads are not silently rewritten.
- Evidence statuses are `verified`, `inferred`, `unresolved`, and `runtime-observed`.
- Methods currently include static analysis, manifest analysis, Git analysis, runtime observation, and user-provided evidence.

The contract rejects absolute paths, parent-directory traversal, invalid line ranges, unknown statuses, and unsupported methods. It does not itself prove that a relationship is correct; the analyzer that creates a record is responsible for choosing an honest status and attaching the actual source evidence.

## Authentication and consent policy

DevAtlas is local-first and **sign-in is never mandatory for core use**.

| Capability | Authentication | Consent |
|---|---|---|
| Local repository analysis | None | User selects/configures the repository |
| Local MCP tools | None | User configures the local MCP process |
| Public GitHub import | None | User initiates import |
| Local Git history | None | Explicit opt-in |
| Pre-push blocking | None | Explicit opt-in |
| Private GitHub import | GitHub authorization only | Explicit authorization |
| Optional cloud sync | Optional DevAtlas account | Explicit opt-in |
| GitHub write actions | GitHub authorization | Per-action permission |

A DevAtlas account must not be required to open the app, import a local repository, inspect graphs, use local analysis, or connect the local MCP server. Private repository access may request GitHub authorization at the moment the user chooses that feature; this is not a requirement to create a DevAtlas account. Tokens must never be stored in browser localStorage or written to logs. Desktop credential storage and authorization/revocation flows remain future implementation work.

## MCP capability discovery

The MCP server exposes `get_intelligence_capabilities`, a read-only capability manifest containing the shared schema version, evidence statuses, interface names, and access policy. It does not claim that proposed full-stack or Git tools are already available.

## Validation

Unit tests cover path and line validation, evidence statuses, versioned envelopes, no-account access for local core features, explicit opt-in, GitHub provider authorization, and optional account-only cloud sync. The MCP protocol smoke test verifies that the capability tool is listed and callable.

## Next implementation slices

1. Refactor existing analysis services behind a shared repository-analysis interface without changing current browser or MCP behaviour.
2. Adapt existing dependency and function-call outputs to the shared evidence envelope incrementally.
3. Add fixture-backed cross-layer analyzers for one supported frontend/backend stack before expanding framework coverage.
4. Keep all local workflows usable without sign-in; implement secure provider authorization only when private GitHub import is built.
