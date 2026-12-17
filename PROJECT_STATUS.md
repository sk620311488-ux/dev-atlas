# DevAtlas — Project Status

This is the persistent handover note for future development sessions. Source code and actual check results take priority over plans.

**Last updated:** 2026-12-17  
**Current phase:** M10 — Mobile navigation accessibility implemented  
**Current release:** Not released  
**Repository visibility:** Public  
**Active feature branch:** `feat/workspace-recovery`  
**Open pull request:** [PR #4](https://github.com/sk620311488-ux/dev-atlas/pull/4) is a draft targeting `feat/combined-backup`; it contains the M09 recovery work and the M10 mobile-navigation merge. PR #5 was merged into this feature branch, not into `main`.

## Product summary

DevAtlas is a local-first browser workspace for organising development projects, viewing project-to-technology connections, keeping technical notes, tracking technologies, and planning milestones.

## Implemented modules

- **Project Hub:** create, edit, delete, search, and view projects.
- **Workspace backup:** version 2 JSON export and validated restore for projects, notes, and milestones; version 1 project-only imports remain supported.
- **Atlas Graph:** read-only SVG map derived from project and technology records.
- **Knowledge Library:** create, edit, delete, and search project-linked notes.
- **Technology Tracker:** searchable technology inventory derived from project records.
- **Timeline:** create, edit, delete, search, and chronologically view project milestones. Milestones remain as unlinked records if their project is deleted.
- **Storage Health:** read-only diagnostics for project, note, and milestone localStorage collections, with backup-first recovery guidance.
- **Mobile navigation:** a menu toggle reveals all workspace destinations on small screens; selecting a destination closes the menu.

## Workspace backup and restore

- Version 2 backup contains `projects`, `notes`, and `milestones` with a shared export timestamp.
- Each collection is validated for record shape, timestamps, size limit, and duplicate IDs before restore.
- Legacy version 1 backups restore projects only and preserve current notes and milestones.
- Import confirmation explains which collections will be replaced.
- Restore attempts to roll back previous localStorage values if a later write fails. Browser storage failures can still limit rollback guarantees.
- Import size limit remains 5 MB.

## Timeline data and behaviour

- Milestones use a separate localStorage key: `dev-atlas.milestones.v1`.
- Each milestone has an ID, project ID, title, description, target date, and created/updated timestamps.
- Milestones are sorted by target date; past, today, and upcoming labels are derived from the date.
- A milestone requires a currently existing project when created or edited.
- Deleting a project does not delete its milestones.
- Timeline storage distinguishes an empty timeline from malformed or inaccessible storage and skips automatic writes in the unknown state.
- Timeline milestones are included in version 2 combined workspace backups.

## Technology

- React 19, TypeScript, Vite, handwritten CSS.
- Browser localStorage for projects, notes, and milestones.
- React-rendered SVG for Atlas Graph.
- Node.js built-in test runner and GitHub Actions.

No AI service, cloud backend, graph library, or additional runtime dependency is required.

## Storage health and recovery

- The Storage Health screen inspects all three local collections without writing, deleting, or repairing data.
- It distinguishes empty, healthy, partially invalid, malformed, and inaccessible collections.
- It reports readable and total record counts when available and gives backup-first recovery guidance.
- A healthy result only means the current loader accepted the records; it is not a guarantee against device or browser failure.

## Verification status

| Check | Status |
|---|---|
| M07 automated tests | Passed: 34 tests; TypeScript check and Vite production build passed on run #176 |
| M08 automated tests | Passed: 38 tests; TypeScript check and Vite production build passed on run #189 |
| M09 automated tests | Passed: 44 tests; TypeScript check and Vite production build passed on run #210 |
| M10 automated test step | Passed on GitHub Actions run #219 |
| M10 TypeScript check and production build | Passed on GitHub Actions run #219 |
| Manual browser testing | Not yet performed |
| Responsive, keyboard, and screen-reader review | Not yet performed |
| Release | Not done |

M10 workflow run [#219](https://github.com/sk620311488-ux/dev-atlas/actions/runs/50065230777) completed successfully on commit `3060d0fc3971d1bc336447754a0cefbda8c57653`. The run's unit-test step and combined TypeScript/build step both passed. Do not infer a manual browser check from CI.

## Known limitations

- Project, note, and milestone data are stored locally in the current browser, not synced between devices.
- Combined backup writes all three local collections; rollback is attempted if a write fails.
- Atlas Graph and Technology Tracker are derived views, not full editors.
- Manual browser interaction, responsive layout, keyboard navigation, and screen-reader behaviour remain unverified.
- The stylesheet imports Google Fonts.

## Next steps

1. Manually verify the mobile menu on a narrow browser viewport.
2. Confirm every destination, including Atlas Graph and Storage Health, can be opened from the menu.
3. Check keyboard focus, Escape/close behaviour, and screen-reader announcements; add fixes if needed.
4. Complete the outstanding manual workflows for backup/restore and storage recovery.
5. Review public repository contents for secrets and personal data before announcing a release.

## Project rules

1. Keep feature work on dedicated branches; do not push directly to `main`.
2. Keep modules small and understandable.
3. No AI dependency, paid API, account system, or cloud backend in the current prototype.
4. Distinguish automated CI verification from manual browser verification.
5. Update this status and the development log after meaningful changes.
