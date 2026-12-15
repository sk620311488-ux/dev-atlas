# DevAtlas — Project Status

This file is the persistent handover note for contributors and future development sessions.

**Last updated:** 2026-12-15  
**Current phase:** 00 — Foundation  
**Current release:** Not released

## Current state

- [x] Private GitHub repository created.
- [x] Product name and core concept established.
- [x] Initial product scope documented.
- [x] Initial architecture decisions documented.
- [ ] Web app scaffold created.
- [ ] First app screen running locally.
- [ ] Project create/list flow implemented.
- [ ] Basic tests added.

## Current milestone — M00 Repository foundation

Goal: make the repository understandable and keep project decisions outside chat history.

Completion criteria:
- [x] README explains the product and current status.
- [x] Product scope is documented.
- [x] Roadmap is documented.
- [x] Architecture decisions are documented.
- [x] Contribution workflow is documented.
- [ ] Initial app scaffold is created and verified.

## Next milestone — M01 Web application shell

Goal: create the smallest working React + TypeScript + Vite app.

Expected outcome:
- App starts with one documented command.
- A clean DevAtlas application shell renders.
- No database, graph editor, authentication, cloud sync, or AI integration yet.
- Basic test and lint/type-check commands are available.

## Important project rules

1. Do not add a feature just because it sounds useful. It must support the MVP.
2. Do not introduce backend/cloud services until a concrete requirement needs them.
3. Do not add AI features or paid API dependencies.
4. Do not build all modules at once.
5. Update this file whenever a milestone changes.
6. Keep setup instructions accurate and test them before marking them complete.

## Handover note

When continuing work in a new chat or development session, read:
1. `README.md`
2. `PROJECT_STATUS.md`
3. `docs/PRODUCT_SCOPE.md`
4. `docs/ROADMAP.md`
5. `docs/architecture/DECISIONS.md`

Then inspect the actual source tree and latest commits. Documentation describes intended behaviour; the codebase is the source of truth for implemented behaviour.
