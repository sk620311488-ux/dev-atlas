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
- [x] Dependency installation verified by GitHub Actions.
- [x] TypeScript check verified by GitHub Actions.
- [x] Production build verified by GitHub Actions.
- [x] Latest workflow's install and build steps passed.
- [ ] Browser behaviour checked manually.

## Current milestone — M02 Project Hub

Implemented and CI-verified:
- Project cards live in `src/features/projects/ProjectCard.tsx`.
- Create and edit share one form in `src/features/projects/ProjectFormModal.tsx`.
- App state handles creating, editing, and deleting projects.
- Editing preserves the project ID and refreshes `updatedAt`.
- Project action buttons have matching layout styles.
- Corrected `@types/react-dom` to a published compatible version.
- GitHub Actions successfully completed dependency installation, TypeScript checking, and the Vite production build for the latest source commit.

Manual verification still required:
- Create a project and confirm it appears.
- Edit its name/details and confirm the changes appear.
- Reload the page and confirm local persistence.
- Search for a project.
- Delete a project and confirm it disappears.

## Known limitation

Project data is stored in this browser's local storage. It is not synced across devices and is not a backup. Clearing browser data may remove it.

## Next steps

1. Manually test the complete Project Hub flow in a browser.
2. Add unit tests for project data validation and storage.
3. Add export/backup before expanding stored data.
4. Test storage failure handling.

## Important project rules

1. Do not add features outside the MVP without a clear user need.
2. No AI, paid API, account system, or cloud backend in the MVP.
3. Keep modules small and easy to understand.
4. Do not mark a feature complete until it has been run and checked.
5. Update this file after each milestone.

## Handover

Read `README.md`, this file, `docs/PRODUCT_SCOPE.md`, `docs/ROADMAP.md`, and `docs/architecture/DECISIONS.md`. Then inspect the current branch and actual source tree. Docs describe intent; code and test results determine implementation status.
