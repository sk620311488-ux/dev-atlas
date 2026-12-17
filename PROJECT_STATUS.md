# DevAtlas — Project Status

This is the persistent handover note for future development sessions. Source code and actual check results take priority over plans.

**Last updated:** 2026-12-17  
**Current phase:** M09 — Storage health diagnostics implemented; CI and manual verification pending  
**Current release:** Not released  
**Repository visibility:** Public  
**Active feature branch:** `feat/workspace-recovery`  
**Existing draft PR:** [PR #1](https://github.com/sk620311488-ux/dev-atlas/pull/1) tracks the earlier web-app-shell branch; Timeline is being developed separately.

## Product summary

DevAtlas is a local-first browser workspace for organising development projects, viewing project-to-technology connections, keeping technical notes, tracking technologies, and planning milestones.

## Implemented modules

- **Project Hub:** create, edit, delete, search, and view projects.
- **Workspace backup:** version 2 JSON export and validated restore for projects, notes, and milestones; version 1 project-only imports remain supported.
- **Atlas Graph:** read-only SVG map derived from project and technology records.
- **Knowledge Library:** create, edit, delete, and search project-linked notes.
- **Technology Tracker:** searchable technology inventory derived from project records.
- **Timeline:** create, edit, delete, search, and chronologically view project milestones. Milestones remain visible as unlinked if their project is deleted.
- **Storage Health:** read-only diagnostics for project, note, and milestone localStorage collections, with recovery guidance.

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
- Timeline milestones are not yet included in the Project Hub JSON backup.

## Technology

- React 19, TypeScript, Vite, handwritten CSS.
- Browser localStorage.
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
| Previous branch tests | 28 passed, 0 failed |
| Previous branch TypeScript / production build | Passed |
| Timeline automated tests | Passed: 34 tests, 0 failed on M07 application revision |
| Timeline TypeScript / production build | Passed on M07 application revision |
| M08 branch tests / TypeScript / build | Passed on application-code revision: 38 tests, 0 failed |
| M09 branch tests / TypeScript / build | Passed: 44 tests, 0 failed; TypeScript check and Vite production build passed on run #210 |
| Manual browser testing | Not yet performed |
| Responsive and keyboard review | Not yet performed |
| Release | Not done |

GitHub Actions run #176 passed on the M07 application-code revision: 34 tests passed, 0 failed; TypeScript checking and the Vite production build passed. M08 application-code revision passed GitHub Actions run #189: 38 tests passed, 0 failed; TypeScript checking and Vite production build passed. M08 documentation-only branch-head run #196 passed. M09 corrected branch head `b3f4c4a84e0a36b3ab403b36244b960c7ac9eef0` passed GitHub Actions run #210: 44 tests passed, 0 failed; TypeScript checking and the Vite production build passed. Manual browser testing remains outstanding.

## Known limitations

- Project, note, and milestone data are stored locally in the current browser, not synced between devices.
- Combined backup writes all three local collections; rollback is attempted if a write fails.
- Atlas Graph and Technology Tracker are derived views, not full editors.
- Manual browser interaction, responsive layout, and keyboard accessibility remain unverified.
- The stylesheet imports Google Fonts.

## Next steps

1. When a browser is available, verify the Storage Health page against empty, healthy, partial, malformed, and inaccessible storage states.
2. When a browser is available, test empty, healthy, partial, malformed, and inaccessible storage states.
3. Test combined export/import, legacy import, and restore failure handling.
4. Test responsive layout and keyboard access.
5. Review public repository contents for secrets and personal data before announcing a release.

## Project rules

1. Keep feature work on dedicated branches; do not push directly to `main`.
2. Keep modules small and understandable.
3. No AI dependency, paid API, account system, or cloud backend in the current prototype.
4. Distinguish automated CI verification from manual browser verification.
5. Update this status and the development log after meaningful changes.


## M10 — Mobile navigation accessibility
- Implemented a mobile menu control so the hidden desktop sidebar destinations can be opened on small screens.
- Navigation closes after a destination is selected.
- Automated CI and manual mobile verification are pending.
