# DevAtlas — Project Status

This file is the persistent handover note for contributors and future development sessions.

**Last updated:** 2026-12-15  
**Current phase:** 02 — Project Hub  
**Current release:** Not released

## Current state

- [x] Private GitHub repository created.
- [x] Product concept, scope, roadmap, and architecture documented.
- [x] Web application source scaffold committed to `feat/web-app-shell`.
- [x] Initial dashboard UI and project CRUD prototype added.
- [x] Browser local-storage adapter added.
- [x] Local setup documentation added.
- [x] Project card and create/edit form extracted into feature components.
- [x] Project edit flow implemented in source.
- [x] Corrected the unavailable `@types/react-dom` version in package.json.
- [ ] Dependency installation verified by CI.
- [ ] TypeScript check verified.
- [ ] Production build verified.
- [ ] Browser behaviour checked manually.
- [ ] Automated GitHub Actions build check passing.

## Current milestone — M02 Project Hub

Implemented in source:
- Project cards now live in `src/features/projects/ProjectCard.tsx`.
- Create and edit share one form in `src/features/projects/ProjectFormModal.tsx`.
- App state handles creating, editing, and deleting projects.
- Editing preserves the project ID and refreshes `updatedAt`.
- Package version for `@types/react-dom` corrected from the unavailable 19.3.2 range to the published 19.3.0 range.

Verification still required:
- Latest GitHub Actions run after the dependency correction.
- `npm run typecheck` and `npm run build`.
- Browser checks for create, edit, reload persistence, search, and delete.

## Known CI issue and diagnosis

The earlier run reached `npm install` and failed with:
`No matching version found for @types/react-dom@^19.3.2`.
The package version was corrected. This is a source-level fix only until a new CI run confirms installation and build.

## Next steps

1. Confirm CI passes with the corrected dependency.
2. Add unit tests for project data validation and storage.
3. Add export/backup before expanding stored data.
4. Test storage failure handling and the complete Project Hub flow.

## Important project rules

1. Do not add features outside the MVP without a clear user need.
2. No AI, paid API, account system, or cloud backend in the MVP.
3. Keep modules small and easy to understand.
4. Do not mark a feature complete until it has been run and checked.
5. Update this file after each milestone.

## Handover

Read `README.md`, this file, `docs/PRODUCT_SCOPE.md`, `docs/ROADMAP.md`, and `docs/architecture/DECISIONS.md`. Then inspect the current branch and actual source tree. Docs describe intent; code and test results determine implementation status.
