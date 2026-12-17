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
