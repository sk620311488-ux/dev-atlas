# M30 — Local pre-push advisory (first slice)

This opt-in manual dry-run compares two **explicit local commit hashes** and reuses the M28 Git change parser and M27 static analyzers. It does not authenticate, contact a remote, install a hook, push, rewrite source, or block a push.

## Run

From the DevAtlas project directory (Node.js and Git required):

```sh
node mcp-server/pre-push-advisory-cli.mjs "ABSOLUTE_CHECKOUT" OLD_FULL_SHA NEW_FULL_SHA --consent
```

Use the old destination commit you have verified separately and the new source commit. Do not assume the old local tracking reference is current remotely. For a new ref, use all zeroes of the repository's object-ID length for old; for deletion use all zeroes for new. SHA-1 and SHA-256 repositories are supported by local Git's object format. Save the JSON output to a private file **outside** the checkout if you want to retain it, then use **Pre-push Risk → Open advisory report**. No automatic retention or upload occurs. Metadata may include private paths and commit hashes.

Optional MCP: set `DEVATLAS_PRE_PUSH_ADVISORY=1` in the owner-configured local MCP process and call `analyze_push_risk` with `old_commit` and `new_commit`. The configured checkout is the only repository location; MCP accepts no arbitrary paths or hook commands.

## What it reports

- Outgoing candidate commits (new reachable minus old reachable); endpoint changes including renames/deletions, plus distinct paths touched in each candidate commit using its first parent. With no baseline, the list is only bounded local reachability, not confirmed outgoing remote changes.
- Target and available baseline graphs derived independently from regular Git blobs at each exact hash; uncommitted changes cannot invalidate the graphs. The baseline can expose impact of deleted or renamed source.
- Upstream potentially affected paths, downstream context paths, and source-line evidence. Resolved file imports are verified static references; cross-layer relationships are inferred. Traversal collapses to file paths, so a path chain does not prove a symbol-level call or runtime impact.
- Relevant architecture node types, unresolved counts, unmapped paths, and partial/unavailable reasons. A complete status means bounded analysis succeeded, not that this application is safe to deploy. No breakage or runtime prediction is guaranteed.
- Shallow history, missing objects, new branches, non-fast-forward changes, ref deletion, unsupported source, and limits are represented conservatively. Analysis failures return unavailable or partial and remain non-blocking.

## Bounds and privacy

100 commits, 500 distinct changed paths, per tree up to 200 supported regular files, 512 KiB per file and 10 MiB aggregate source, 150 relationships per direction with depth five, 150 node records per graph, 45-second Git scan budget. Git reads have individual time/output caps and disable lazy remote fetching. Report viewer accepts up to 4 MiB JSON. No patch bodies or raw source are exported; hidden, generated, credential-like and unsafe paths are excluded. Some legitimate paths can therefore be absent. Static unresolved references are counted rather than guessed.

## Remaining gates

No hook installation/disable/uninstall or blocking integration exists. Real production repository and Windows desktop build verification, broad framework coverage, and hook latency/monitoring remain separate work. Tests use real temporary Git repositories (single/multiple commits, transient and renamed/deleted paths, non-fast-forward/ref deletion, missing commits, dirty working tree, capped coverage, explicit opt-in, and fail-open CLI). No remote is contacted during tests.
