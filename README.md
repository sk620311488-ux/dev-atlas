# DevAtlas

**Your entire development world, mapped.**

DevAtlas is a local-first visual workspace that helps developers organise projects, understand architecture, connect technical knowledge, and track their work — without requiring an AI service.

> **Project status:** Planning and foundation  
> **First target:** A working web MVP, followed by a desktop build.

## Why DevAtlas?

Development work is spread across repositories, folders, APIs, databases, services, notes, and documentation. DevAtlas aims to bring those pieces into one understandable workspace.

The core idea is an **Atlas Graph**: a visual map connecting a developer's projects and the important parts inside them.

## Product principles

1. **Local-first:** Core work should remain available on the user's device.
2. **Simple before powerful:** Ship a small, reliable product before adding advanced modules.
3. **No AI dependency:** The product must be useful without paid model APIs or AI features.
4. **Visible relationships:** Make connections between projects, components, technologies, and documents easy to understand.
5. **User-owned data:** Prefer transparent storage and exportable data formats.
6. **Modular development:** Each feature should have a clear boundary and its own documentation.

## Initial MVP

- **Project Hub:** Create, view, edit, and organise projects.
- **Atlas Graph:** Add project components and connect them visually.
- **Knowledge Library:** Attach notes and documentation to projects/components.
- **Technology Tracker:** Record languages, frameworks, tools, and services.
- **Timeline:** Record meaningful project milestones.

The first release will prioritise the Project Hub and a basic Atlas Graph. Other modules follow only after the foundation works.

## Planned technology

| Area | Initial choice |
|---|---|
| Language | TypeScript |
| Web UI | React |
| Build tool | Vite |
| Styling | Tailwind CSS |
| Graph canvas | React Flow |
| Validation | Zod |
| Local database | SQLite (desktop phase); browser storage for early web prototype |
| Desktop | Tauri |
| Tests | Vitest, then Playwright |

These are initial choices, not irreversible commitments. See [Architecture Decisions](docs/architecture/DECISIONS.md).

## Documentation

- [Product scope](docs/PRODUCT_SCOPE.md)
- [Roadmap](docs/ROADMAP.md)
- [Architecture decisions](docs/architecture/DECISIONS.md)
- [Development workflow](CONTRIBUTING.md)
- [Project status](PROJECT_STATUS.md)
- [Development log](docs/DEVELOPMENT_LOG.md)

## Development status

The repository is currently in the foundation phase. No feature should be described as implemented until it exists in the codebase and has been checked.

## License

No open-source license has been selected. Until one is added, standard copyright applies. The repository is private.
