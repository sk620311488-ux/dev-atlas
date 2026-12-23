# M27 — Full-stack architecture: first implementation slice

This slice adds a separate, local-first browser/desktop explorer and a local MCP query. It does not replace existing file and function graphs.

## Supported source analysis

- Pick a local folder or JavaScript/TypeScript/SQL files in **Full-stack Atlas**. The analysis runs in a dedicated browser worker, does not execute project code, and is cleared when leaving the view or selecting Clear analysis.
- Filter architecture nodes by layer/name/path. Select a node and follow its incoming/outgoing relationships; inspect source paths, line numbers, evidence status and unresolved candidates.
- The same shared analyzer powers `get_full_stack_architecture` against the local MCP repository snapshot. Call `refresh_repository_index` after source changes. Optional `limit` is 1–2000, default 500; returned edges always refer to returned nodes.
- Supported patterns: literal root-relative fetch/axios requests; Express-style app/router/server method registrations with single named handlers; simple named function declarations, including supported relative named imports/aliases; literal db/supabase/client.from references matched to SQL CREATE TABLE declarations.
- All relationship edges are **inferred**. Static evidence does not establish runtime routing, bindings, execution or authorization. SQL declarations are verified source evidence, not proof of a deployed table.
- Dynamic paths/methods, ambiguous declarations, middleware chains, unsupported imports and unmatched schema objects remain unresolved where detected. The heuristic scanner is not a compiler; typed/arrow function bodies, JSX, regex/template edge cases, router mounting, ORM, dependency injection, SQL quoting and serverless invocations are not comprehensive.
- Limits: 5,000 selected source files, 2 MiB per file, 100 MiB source total, 150,000 tokens per file, 750,000 tokens overall, 10,000 nodes, 20,000 edges and 5,000 unresolved records. Generated/hidden directories and unsupported extensions are skipped. UI renders bounded pages rather than the entire graph.

## Optional read-only backend metadata

Static analysis needs no backend credentials, network, or account. Optional provider metadata is an explicit **Backend Access** action on web or desktop, or local CLI action, not an OAuth sign-in or MCP credential tool. In desktop select Supabase or Firebase, enter the project reference and a scoped provider access token, then explicitly consent and connect. The password field is cleared before IPC; the main process makes one bounded GET and discards the credential. Cancel/navigation aborts the request. Metadata is kept in memory until cleared. This is token authentication, not a full OAuth account login. Use it only with a project you are authorized to inspect.

1. Use a provider access token with the smallest available read permission. Supabase uses the Management API's database-read permission; Firebase uses the Firebase read-only OAuth scope. Do not use a service-role key, paste tokens into chat, store tokens in source, or pass them as command arguments.
2. Make the token available to the local CLI process as `DEVATLAS_BACKEND_TOKEN` using your own secure local secret-management workflow. The process removes the environment entry after reading it and does not persist the token.
3. Explicitly invoke the local command, choosing one provider:
   ```sh
   node mcp-server/backend-metadata-cli.mjs supabase YOUR_PROJECT_REF --consent
   node mcp-server/backend-metadata-cli.mjs firebase YOUR_PROJECT_ID --consent
   ```
4. Review the metadata in your local terminal. The command neither changes the remote project nor writes any files. Closing the process ends the connection; revoke the token from the provider when appropriate. Terminal output may be retained by your terminal, so treat schema metadata as sensitive.

Supabase uses the [Management API OpenAPI metadata endpoint](https://supabase.com/docs/reference/api/v1-get-database-openapi), returning bounded object/column names exposed by the API. It is not a complete physical database inventory. Firebase uses the [Firebase project GET endpoint](https://firebase.google.com/docs/reference/firebase-management/rest/v1beta1/projects/get) and returns only project identity/state, not Firestore documents or schema. Requests have fixed hosts, timeout, response caps and no redirects. Read-only describes DevAtlas's operations, not the token's underlying privileges.

Provider metadata is kept separate from inferred source graph relationships and marked runtime-observed when received. No live provider has been contacted in automated tests; mock HTTPS responses cover consent, paths, output filtering, errors and response caps.

## Remaining release gates

Broad framework/ORM and edge-function coverage, precise compiler-based scope resolution, visually laid-out whole-repository graph, live provider smoke tests with a separately authorized test account, and desktop installer verification remain limited or future work. M28–M30 remain separate milestones.

Web uses the same bounded metadata GET via the browser, only with an appropriately scoped PAT or short-lived OAuth access token. CORS is provider-dependent; live provider authorization remains to be verified. No provider secrets may be bundled.
