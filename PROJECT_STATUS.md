# DevAtlas — Project Status

**Last updated:** 2026-12-21  
**Current phase:** M25 — Function Intelligence & Call Graph MCP  
**Published release:** v0.1.0 (prerelease; older feature baseline)  
**Next release target:** v0.2.0  
**Repository:** Public, MIT licensed  
**Current integration branch:** `feat/mcp-m25-mainline-release` (created from main; final integration CI pending)

## Product summary

DevAtlas is a local-first visual code-intelligence workspace. Its web app provides a progressive module/folder/file explorer and a separate full-repository graph. Its local MCP server gives compatible AI coding agents read-only, evidence-backed access to repository structure, dependencies, symbols, and function-call candidates.

## Implemented capabilities

- Project Hub, workspace backup/restore, Atlas Graph, Knowledge Library, Technology Tracker, Timeline, and Storage Health.
- Code Atlas repository import and module-first progressive navigation.
- Separate Full Repository Graph view; it does not replace the progressive explorer.
- Public GitHub repository import in the web app.
- Local MCP scanner for Dart, Python, JavaScript, TypeScript, Java, Go, and Rust.
- MCP tools: `get_repository_summary`, `refresh_repository_index`, `search_code`, `get_symbol_context`, `get_dependencies`, `analyze_impact`, `list_modules`, `get_module`, `get_file`, `get_function_call_graph`, and `analyze_function_impact`.
- Function/method call graph is separate from the main architecture graph, preserving its visibility and layout.

## MCP scan limits and evidence

- Up to 20,000 supported source/manifest files per scan.
- Up to 2 MiB per source file and 100 MiB of source text per scan.
- MCP symbol extraction is capped at 50,000 symbols and enforces the cap during extraction.
- Browser-persisted symbol metadata keeps a separate 10,000-symbol cap to reduce localStorage quota failures.
- JS/TS relative paths are normalized and commented-out imports are ignored.
- Java resolution recognises detected Maven/Gradle source roots.
- Go support includes grouped imports, nested go.mod roots, and edges to every indexed file in the imported package.
- Dependency edges are only created for explicit imports that resolve to indexed source files. Unresolved imports remain separate.
- Function-call edges are heuristic unique-name candidates, not compiler- or runtime-proven relationships. Ambiguous and unindexed calls are returned as unresolved.
- All MCP tools are read-only with respect to repository files. Source is read locally from the explicitly configured repository path and is not uploaded by DevAtlas.

## Verification

| Scope | Result |
|---|---|
| M24 multi-language hardening | 98/98 tests passed; TypeScript check and production build passed — [run #50716350259](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50716350259) |
| M25 function-call MCP | 106/106 tests passed; TypeScript check and production build passed (latest integration CI pending)(https://github.com/sk620311488-ux/dev-atlas/actions/runs/50716724303) |
| MCP stdio startup | Automated MCP stdio initialize/tools-list/get_file protocol smoke test passed in M25 CI |
| Final mainline integration | Pending CI on `feat/mcp-m25-mainline-release` |
| External MCP host configuration | Not manually exercised with a specific host yet |
| Browser/mobile/keyboard/screen-reader workflows | Manual verification still required |

## Release and deployment

- Existing v0.1.0 prerelease contains an older baseline.
- The integration branch preserves the existing Electron desktop packaging configuration and adds MCP dependencies/scripts.
- v0.2.0 will be published only after the mainline integration CI passes.
- GitHub Pages deploys automatically from a successful push to `main`; the live site must be checked after deployment.
- Windows installer publication is a separate manual workflow dispatch and will use tag `v0.2.0`.

## Known limitations

- The language adapters are heuristic first-pass analysis, not full compiler ASTs.
- JS/TS multiline imports, Java wildcard imports, complex Go build constraints, and Rust use trees are not fully parsed.
- Full external package inventory for JavaScript/TypeScript, Java, Go, and Rust is not yet implemented.
- Function call analysis cannot reliably resolve dynamic dispatch, reflection, aliases, callbacks, overloads, macros, or generated code.
- Manual real-repository browser testing and host-specific MCP client testing remain outstanding.

## Next steps

1. Complete CI for the mainline integration branch while preserving Electron packaging.
2. Review and merge the integration PR into `main`.
3. Verify the GitHub Pages deployment and updated README.
4. Dispatch the Windows release workflow with tag `v0.2.0` and verify the installer asset.
5. Complete manual browser and MCP-host checks when a desktop environment is available.
