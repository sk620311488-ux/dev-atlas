# M11–M18 Stabilization Audit

Status: in progress  
Working branch: `feat/m11-m18-stabilization`  
Base: M18 branch `feat/m18-architecture-canvas`  
Main branch: unchanged

## Scope

This pass corrects and verifies the existing M11–M18 implementation before any M19 work. M19 remains reserved for a graph UI/visualization redesign for desktop and mobile. No unrelated features are included here.

## Initial code-review findings

### Confirmed from current implementation

1. **Mobile module overview overflow (M18).** The mobile media rule forces the module grid to three fixed 220px columns and a 900px minimum width. This makes the graph wider than a phone viewport and leaves users looking at clipped cards unless they manually pan horizontally.
2. **Module wires are not anchored to rendered cards.** The SVG uses a fixed 900×560 viewBox and hard-coded node coordinates, while cards are laid out independently by CSS Grid. Card height, row count, viewport width and filtering can all change independently, so wires cannot reliably terminate at the actual card positions.
3. **File-level view is a list, not a file graph.** Opening a module renders file cards and a connected-module panel. The inspector lists verified file dependencies, but the module's file nodes and their edges are not rendered as a connected graph. This is an existing M11–M18 capability gap, not an M19 feature request.
4. **Dependency extraction is intentionally heuristic.** Dart/Python imports are parsed line-by-line and resolved only against selected files. Multiline imports, dynamic imports, full Python package resolution and more complex language semantics are outside current coverage. The UI must continue to label only resolved import edges as verified and avoid implying completeness.
5. **External dependency intelligence is manifest-declaration data.** The parser is a lightweight first pass over supported manifests. It does not resolve lockfiles or prove that a declared package is installed or used. Status must remain “declared”, not “installed”.
6. **Module boundaries are path-derived.** The current grouping uses repository path prefixes (including conventional roots such as `lib` and `src`), not semantic architecture detection. Module labels should not imply that these are necessarily business/domain boundaries.

## First stabilization fix

- Replaced the phone layout's forced three-column, 900px-wide grid with a single-column, viewport-bounded module list.
- Disabled the fixed-coordinate SVG wire overlay on narrow screens because those coordinates cannot align reliably with the reflowed mobile cards. The verified module-connection list remains available below the cards.
- Desktop layout and all analysis/indexing behaviour remain unchanged in this first fix.

## Additional correctness fixes applied

7. **Dart package identity was lost after reload.** The dependency cache previously persisted import records but not the selected Dart package name. On reload, valid `package:<name>/...` imports could become unresolved because the graph was rebuilt without the package identity. The cache now stores the package name and graph reconstruction uses it as the default; a regression test covers save/load/rebuild.
8. **Declared external dependencies disappeared after reload.** The UI previously held manifest-derived dependency records only in component state. They are now persisted as bounded, validated local metadata and restored on page reload. Repository reset clears this metadata too. A regression test covers save/load/clear.

## Verification still required

- Run the complete automated test suite, TypeScript check and production build on this branch.
- Add regression tests for module grouping edge cases and dependency resolver limitations.
- Review GitHub import, incremental cache behaviour, source/symbol limits, storage failure paths and stale-cache handling.
- Correct desktop wire geometry so edges are tied to actual rendered node positions, not fixed guessed coordinates.
- Inspect module drill-down and verify file-to-file dependency navigation end-to-end.
- Manual mobile and desktop browser testing remains necessary; automated CI alone cannot validate touch/pan usability.

## M19 boundary

Do not start M19 until M11–M18 stabilization is complete. M19 should focus only on graph presentation and interaction quality on desktop and mobile.