# Architecture Decision Records

This document records decisions and their reasoning. Decisions can change, but changes should be deliberate and documented.

## ADR-001 — Start with a web application

**Status:** Accepted

**Decision:** Build the first working interface as a React + TypeScript web app using Vite.

**Reasoning:** Fast development feedback, browser access without desktop packaging, later Tauri compatibility, and useful TypeScript checks.

**Consequence:** Keep browser-specific code isolated so desktop integration does not spread across every module.

## ADR-002 — Desktop through Tauri after the web MVP

**Status:** Proposed

**Decision:** Use Tauri for the desktop version after the main web experience is stable.

**Reasoning:** Reuse the web UI while gaining native desktop capabilities.

**Consequence:** Do not add desktop complexity to the first web milestone.

## ADR-003 — Local-first and no AI dependency

**Status:** Accepted

**Decision:** Core product functionality must not require an AI provider, paid API, or permanently available cloud backend.

**Reasoning:** Predictable cost, offline-friendly behaviour, user control, and a useful product without external model dependencies.

**Consequence:** Cloud sync and AI are not part of the MVP.

## ADR-004 — Start with simple persistence

**Status:** Proposed

**Decision:** Use a simple persistence layer for the first web prototype; evaluate SQLite for the Tauri desktop application.

**Reasoning:** Avoid solving database and native integration problems before validating the core workflow.

**Consequence:** Define repository/data interfaces so the persistence implementation can change without rewriting UI components. Browser storage is not equivalent to a durable desktop database.

## ADR-005 — Use React Flow for the Atlas Graph

**Status:** Proposed

**Decision:** Evaluate React Flow for the graph editor.

**Reasoning:** It provides an established foundation for nodes, edges, and interactive graph canvases.

**Consequence:** Keep graph domain types independent from the graph library's internal types.

## ADR-006 — Keep modules small

**Status:** Accepted

**Decision:** Each major feature has a clear module boundary and its own tests/documentation where useful.

**Reasoning:** The product should remain understandable to a small team and beginner contributors.

**Consequence:** Avoid premature microservices, plugin systems, event buses, and generic frameworks.
