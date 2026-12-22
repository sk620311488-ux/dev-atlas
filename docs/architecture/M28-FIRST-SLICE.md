# M28 — Optional local Git history (first implementation slice)

M28 adds manual local capture, bounded retention, a searchable browser/desktop snapshot viewer, and opt-in local MCP queries. It does not install hooks, modify Git objects or refs, perform network operations, or require a DevAtlas account.

## Capture and inspect

Install Git and Node.js on your computer. From a DevAtlas source checkout, choose the root of the Git repository to inspect and an **existing private directory outside that checkout and its Git data directories**. All paths must be absolute.

```sh
node mcp-server/git-history-cli.mjs capture "ABSOLUTE_CHECKOUT" "ABSOLUTE_HISTORY_STORE" --consent
```

The command prints the generated JSON file's path, commit/observation counts, and HEAD. Open that JSON file in **Git History → Open history snapshot**. Filter commits by subject, ID or changed path, inspect added/modified/removed/renamed paths and parents, then select a captured reference observation to compare it with the previous retained capture. The viewer only holds the explicitly imported snapshot in memory; leaving the view or clearing it removes that in-memory copy.

Run capture again whenever you want a new observation. DevAtlas merges new observations with retained history for that checkout (including previously observed commits subsequently removed from HEAD by amend/rebase). It records branch and remote-tracking refs **as they exist locally**. A changed remote-tracking ref can result from fetch, push, or other activity; no exact push event, remote server time, or complete push journal is inferred.

## Optional retention and cleanup

```sh
node mcp-server/git-history-cli.mjs capture "ABSOLUTE_CHECKOUT" "ABSOLUTE_HISTORY_STORE" --consent --limit=50 --retention-days=30
node mcp-server/git-history-cli.mjs export "ABSOLUTE_CHECKOUT" "ABSOLUTE_HISTORY_STORE" --consent
node mcp-server/git-history-cli.mjs purge "ABSOLUTE_CHECKOUT" "ABSOLUTE_HISTORY_STORE" --consent
```

- Default capture: up to 100 HEAD-reachable commits; request 1–250. Metadata includes hash, parent IDs, author/committer timestamps, subject, changed paths and status. No author emails or file bodies are collected.
- Each commit records at most 500 changed paths. Each observation records at most 1,000 local and remote-tracking refs. Retain at most 250 commits, 60 observations, and 8 MiB per checkout record.
- Retention defaults to 90 days (1–90 configurable), **measured from last local observation**, not commit date. Expired records are removed on the next successful capture; there is no background timer.
- Records are identified by a hash of the canonical checkout root and Git directory. Separate clones/worktrees have separate records. Store uses an exclusive lock and an atomic replacement; interrupted captures do not intentionally replace the prior valid snapshot. If a process crashes and leaves a lock, verify no capture remains active before removing the stale matching lock file.
- Export prints the retained snapshot to stdout; a user may redirect it to a local file. Purge deletes only the matching validated record, not Git history or source. Exported copies and browser in-memory views are separate; clear/delete them independently. Corrupt files require manual removal of the identified record.
- Built-in exclusions cover common credential/key paths and generated directories. Recognizable token/credential patterns in commit subjects are redacted on a best-effort basis. Filenames, commit subjects and refs can themselves contain private information: review snapshots before sharing. Store files use restrictive permissions where supported; choose a private directory.

## MCP integration (separate opt-in)

Start the existing local MCP server with `DEVATLAS_GIT_HISTORY=1` in its environment. Without that explicit owner configuration, history tools return a disabled error without running Git. To query persisted history, also set `DEVATLAS_GIT_HISTORY_STORE` to the same absolute store directory. Set these only in the local MCP client's configuration; history results may be retained by the MCP host.

- `get_git_change_timeline`: optional `source` = `live` (default) or `stored`, optional `limit` = 1–25. Returns bounded recent commits, current/latest observation and observed ref changes. Live reads HEAD-reachable history and does not write a store. Stored loads the explicitly configured local record.
- `get_git_commit_context`: full `commit_id` from the latest history query. Matches changed paths against the **current indexed** M27 architecture nodes. It is not a historical graph reconstruction, a verified impact analysis or a guarantee of runtime behavior.
- MCP accepts no arbitrary repository path or raw Git revision expression in these tools. It does not expose capture/purge writes.

## Coverage and limitations

- Merge changed paths use the first parent; shallow boundaries are marked incomplete instead of assuming all files were added. HEAD may be detached or unborn. Rename detection is bounded and heuristic; a move may be shown as add/delete. Binary file status is observable, but file/patch contents are not stored.
- A capture uses read-only Git commands with optional locks disabled, no lazy fetch, no allowed network protocols, fixed arguments, output limits, and a 45-second scan budget. Reference changes detected during capture cause it to fail rather than persist inconsistent metadata.
- Metadata-only mode intentionally does **not** retain diff bodies or patches, detect exact historical pushes, monitor Git continuously, scan all branch-only commit histories, or run Git from inside the browser/desktop renderer. Patch retention, advanced redaction, background observation, and historical architecture snapshots are future work. The installed desktop packaging includes the viewer; the capture CLI is run from the Node.js source checkout.
- No live private repository, external provider or network Git remote was accessed in automated fixture tests. Tests cover ordinary commits, rename/delete, binary paths, merge, amend, deleted refs, shallow/detached/unborn HEAD, lock/retention, CLI export/purge, malformed snapshots, opt-in and MCP path context.
