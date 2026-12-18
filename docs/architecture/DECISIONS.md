# Architecture Decision Records

This document records the decisions that explain the current implementation. Proposed ideas are labelled clearly and must not be mistaken for shipped technology.

## ADR-001 — Start with a web application

**Status:** Accepted and implemented

**Decision:** Build the first working interface with React, TypeScript, and Vite.

**Reasoning:** Fast feedback, a familiar web stack, and the option to evaluate desktop packaging later.

**Consequence:** Browser-specific persistence remains isolated in library modules.

## ADR-002 — Desktop through Tauri after web validation

**Status:** Proposed

**Decision:** Evaluate Tauri only after the web prototype's core workflows are stable.

**Reasoning:** Avoid desktop packaging and native integration complexity before validating the product.

**Consequence:** The current app is a browser application, not a desktop application.

## ADR-003 — Local-first and no AI dependency

**Status:** Accepted and implemented for the current prototype

**Decision:** Core features must not depend on an AI provider, paid API, or hosted application backend.

**Reasoning:** Predictable cost, simpler operation, and user control over local records.

**Consequence:** Project, note, and milestone data currently use browser localStorage. This is browser/device-specific and is not cloud sync or a durable database guarantee.

## ADR-004 — Use browser localStorage for the first prototype

**Status:** Accepted and implemented

**Decision:** Use browser localStorage for project, note, and milestone records in the web prototype. Keep persistence operations in dedicated library modules.

**Reasoning:** The first prototype needs simple persistence without a backend or database service.

**Consequence:** Browser data can be cleared or become unavailable. Combined version 2 workspace backups export all three collections; legacy version 1 project-only backups remain importable. Startup loaders distinguish unsafe storage states and avoid automatic replacement writes. SQLite may be evaluated for a later desktop build.

## ADR-005 — Render the first Atlas Graph with SVG

**Status:** Accepted and implemented

**Decision:** Use React and SVG to render a read-only project-to-technology map.

**Reasoning:** The current graph is derived from existing project records and does not need a full graph editor or additional runtime dependency.

**Consequence:** Custom architecture nodes, custom edges, drag-and-drop layout, and graph persistence are not supported yet. Re-evaluate a graph library only if those requirements become real.

## ADR-006 — Keep modules small

**Status:** Accepted and implemented

**Decision:** Separate project, graph, knowledge, technology, timeline, and recovery features into focused components and data modules.

**Reasoning:** Keep the code understandable and easier to test.

**Consequence:** Avoid premature microservices, plugin systems, event buses, and generic frameworks.

## ADR-007 — Verify before expanding

**Status:** Accepted

**Decision:** Prefer finishing automated checks and manual verification of current workflows before adding new feature modules. Small accessibility and reliability fixes may still be made when testing or user feedback exposes a barrier.

**Reasoning:** More features do not compensate for an unreliable or inaccessible foundation.

**Consequence:** Keep the MVP focused and document what has and has not been verified.


## ADR-008 — Blueprint-inspired Code Atlas with hybrid intelligence

**Status:** Accepted direction; implementation in progress

**Decision:** Build Code Atlas around a navigable 2D node-and-wire canvas inspired by visual programming tools. Keep the existing Atlas Graph as a separate project-to-technology view. Use deterministic repository analysis as the source of truth for files, symbols, and verified dependencies. Add AI as an optional interpretation layer for code explanations and potential change-impact reasoning.

**Reasoning:** Developers should be able to explore software structure visually without learning a complicated graph tool. Static analysis is better suited to exact relationships; AI can help explain context and reason about implications.

**Consequences:**
- The graph should reduce cognitive load through progressive expansion, search, filtering, clear node types, and an inspector.
- AI must not invent or silently create dependency edges. AI-generated impact assessments must distinguish verified relationships from hypotheses.
- Source code must not be sent to an external AI provider without explicit user consent.
- Core graph exploration must remain useful without AI or paid APIs.
- The current canvas prototype contains sample data only. Repository import, parsing, verified graph edges, and AI integration are future work.


## ADR-009 — Start repository analysis with Dart/Flutter and Python file metadata

**Status:** Accepted for the first repository-index milestone

**Decision:** The first Code Atlas import/index scope supports Dart/Flutter and Python only. The initial browser importer records relative paths, file names, extensions, sizes, language labels, and common project manifests. It does not read source contents or claim to understand symbols or dependencies.

**Reasoning:** Begin with the project types the developer actually builds, keep the first import step small, and validate safe local indexing before adding parsers or AI.

**Consequences:**
- Use browser folder selection where available and multi-file selection as a fallback.
- Ignore common generated/dependency folders and reject unsafe relative paths.
- Persist metadata only in local browser storage, with a bounded file count.
- Keep sample canvas relationships distinct from verified code relationships.
- Add Dart/Python symbol analysis as a separate later milestone.


## ADR-010 — First-pass local symbol extraction before dependency graphs

**Status:** Accepted for the first symbol-intelligence implementation

**Decision:** After explicit user selection of a Dart/Python project, read supported source files locally in the browser and extract declaration candidates with a small deterministic recogniser. Persist only symbol metadata (name, kind, path, line, and a bounded signature); never persist or upload source contents.

**Reasoning:** Validate the file-to-symbol workflow without introducing compiler toolchains, parser dependencies, cloud processing, or AI cost. The first implementation should be useful but must be honest about heuristic limits.

**Consequences:**
- Bound source reading to 1 MiB per file and 20 MiB per scan, and cap the symbol index at 10,000 records.
- Label results as declaration candidates and identify the recogniser as line-based/heuristic.
- Keep sample canvas nodes separate from real imported file/symbol metadata.
- Do not create dependency edges until they can be grounded in deterministic source evidence.
- Consider language-specific parser adapters only when the lightweight recogniser's limitations are understood.


## ADR-011 — Evidence-backed file dependency edges

**Status:** Accepted for the first M15 implementation

**Decision:** Derive dependency edges only from explicit Dart `import`, `export`, and `part` directives and Python `import` / `from … import` statements. Create a verified edge only when its target resolves to a source file present in the selected repository. Store the originating path, line, and directive as evidence. Keep unresolved and external imports separate from verified edges.

**Reasoning:** A graph must distinguish facts from guesses. File-to-file import relationships are deterministic enough for a first dependency view; function calls, runtime loading, reflection, conditional imports, and ambiguous package resolution require more advanced analysis.

**Consequences:**
- Import metadata is cached per file and reused by incremental scans; source contents are never persisted or uploaded.
- Dart `package:` resolution is limited to the selected package name and conventional `lib/` layout.
- Python resolution is a first-pass heuristic and does not fully model `sys.path`, namespace packages, dynamic imports, or every packaging layout.
- The dependency explorer is separate from the sample Blueprint canvas until the graph layout and navigation are validated.
