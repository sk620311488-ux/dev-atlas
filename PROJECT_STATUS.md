# DevAtlas — Project Status

**Last updated:** 2026-12-21  
**Current phase:** M25 — Function Intelligence & Call Graph MCP  
**Published release:** [v0.2.0 — Windows x64 installer](https://github.com/sk620311488-ux/dev-atlas/releases/tag/v0.2.0)  
**Repository:** Public, MIT licensed  
**Default branch:** `main` (M25 integration merged)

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
| M25 function-call MCP | 106/106 tests passed; TypeScript check and production build passed — [run #50717584037](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50717584037) |
| MCP stdio protocol | Automated initialize, tools/list, and get_file smoke test passed in CI |
| Main branch integration | 106/106 tests, TypeScript check, and production build passed — [run #50717809369](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50717809369) |
| External MCP host configuration | Not manually exercised with a specific host yet |
| Browser/mobile/keyboard/screen-reader workflows | Manual verification still required |

## Release and deployment

- v0.2.0 is published as a full GitHub Release with the Windows x64 installer: [DevAtlas.Setup.0.2.0.exe](https://github.com/sk620311488-ux/dev-atlas/releases/download/v0.2.0/DevAtlas.Setup.0.2.0.exe).
- The existing Electron desktop packaging configuration is preserved.
- GitHub Pages deployment from `main` completed successfully — [run #50717809365](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50717809365).
- The main-branch build completed successfully — [run #50717809369](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50717809369).

## Known limitations

- The language adapters are heuristic first-pass analysis, not full compiler ASTs.
- JS/TS multiline imports, Java wildcard imports, complex Go build constraints, and Rust use trees are not fully parsed.
- Full external package inventory for JavaScript/TypeScript, Java, Go, and Rust is not yet implemented.
- Function call analysis cannot reliably resolve dynamic dispatch, reflection, aliases, callbacks, overloads, macros, or generated code.
- Manual real-repository browser testing and host-specific MCP client testing remain outstanding.

## Next steps

1. Complete manual browser testing with real Flutter and Python repositories.
2. Check the installed Windows app on a desktop environment.
3. Connect one supported MCP host manually and verify the tools in that host.
4. Complete keyboard, screen-reader, and responsive-layout review.


## Responsive layout follow-up

- Added a 760px tablet/mobile breakpoint for Code Atlas and the workspace overview.
- GitHub import inputs and folder/file actions now stack and wrap instead of forcing a wide three-column row.
- Stats cards collapse at narrow widths; graph canvases retain intentional internal scrolling while the page itself stays within the viewport.
- Updated the sidebar version label to match the published v0.2.0 package.
- GitHub HTTP 403/429 responses now explain rate limiting and provide a folder-import fallback.
- Browser GitHub import remains Dart/Python only; additional language adapters are currently MCP-only.


## Final verification — responsive v0.2.0 refresh

- PR #19 merged to `main` as `cb3dc40eef33a5dffe00d0f495270072985b4a29`.
- PR #19 CI passed: unit tests, TypeScript check, and production build — [run #50798979558](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50798979558).
- Main build passed — [run #50799313357](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50799313357).
- GitHub Pages deployment passed — [run #50799313355](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50799313355).
- Windows installer rebuilt and the previous v0.2.0 release/tag was replaced after tests and packaging succeeded — [run #50799313259](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50799313259).
- Phone viewport smoke test at 390px: no page-level horizontal overflow; import fields stack, mobile navigation opens, and sidebar shows v0.2.0.
- Physical-device visual, keyboard, and screen-reader verification remains pending.
