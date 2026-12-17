# Product Scope

## 1. Product statement

DevAtlas is a local-first visual workspace for developers to organise projects, understand the technologies used by each project, keep related technical notes, and plan project milestones.

It is not an IDE, Git hosting platform, cloud provider, or replacement for a full task manager.

## 2. Intended users

- Students learning software development.
- Indie developers managing multiple projects.
- Freelancers working across client projects.
- Developers who want a compact overview of their projects and technology choices.

## 3. Problem to solve

Development context is spread across repositories, project folders, technology lists, milestones, and personal notes. DevAtlas aims to connect these pieces in one understandable workspace without requiring an AI service or hosted backend.

## 4. Current implemented experience

- **Project Hub:** create, edit, delete, search, and view project records.
- **Workspace backup:** export and validated restore of projects, Knowledge Library notes, and Timeline milestones using versioned JSON. Legacy project-only version 1 backups remain supported.
- **Atlas Graph:** read-only SVG view connecting projects to listed technologies.
- **Knowledge Library:** create, edit, delete, and search technical notes linked to projects.
- **Technology Tracker:** searchable inventory of technologies and the projects using them.
- **Timeline:** create, edit, delete, search, and chronologically view project milestones.
- **Storage Health:** read-only inspection of project, note, and milestone storage, with backup-first recovery guidance.
- **Mobile navigation:** accessible menu control reveals the workspace destinations on small screens and closes after a destination is selected.

The graph maps project-to-technology relationships. It does not support arbitrary architecture nodes, custom edges, or saved graph layouts.

## 5. MVP requirements and boundaries

### 5.1 Project Hub
- Create projects with a name, description, status, and technology list.
- View, search, edit, and delete projects.
- Preserve project identity when editing and confirm before deleting.
- Store project records in browser local storage.
- Use starter examples only when storage confirms a new workspace.

### 5.2 Workspace backup and restore
- Export projects, notes, and milestones together as version 2 JSON.
- Validate app identity, schema version, timestamps, all collection records, collection limits, and duplicate IDs.
- Limit imports to 5 MB and ask before replacing the complete workspace. Version 1 imports replace projects only and preserve current notes and milestones.
- Preserve intentionally empty collections during restore.
- Write the collections as a recoverable operation and attempt rollback if a storage write fails.

### 5.3 Atlas Graph
- Derive project and technology nodes from Project Hub data.
- Draw connections from projects to their listed technologies.
- Highlight connections when a project is selected.
- Keep the first version read-only and avoid a graph dependency.

### 5.4 Knowledge Library
- Create, edit, delete, and search notes by title and content.
- Link notes to existing projects.
- Keep notes if a linked project is deleted and label them as unlinked.
- Store notes separately and warn when persistence fails.

### 5.5 Technology Tracker
- Derive a unique inventory from project technology lists.
- Group names case-insensitively and show which projects use each technology.
- Provide basic category labels and search.

### 5.6 Timeline
- Create milestones linked to a project, with a title, target date, and optional description.
- Edit and delete milestones.
- Display milestones in chronological order and allow search.
- Preserve milestones if a project is deleted, labelling them as unlinked.
- Store milestones locally and warn when storage cannot be read or written.
- Include milestones in version 2 combined workspace backups.

### 5.7 Storage Health
- Inspect project, note, and milestone collections without mutating stored data.
- Distinguish empty, healthy, partially invalid, malformed, and unavailable storage.
- Show record counts when they can be determined.
- Recommend exporting readable data before attempting backup restoration.

### 5.8 Mobile navigation
- Provide a visible menu toggle at the mobile breakpoint.
- Expose every workspace destination, including Atlas Graph and Storage Health.
- Announce the menu's expanded/collapsed state and close it after navigation.

## 6. Explicitly out of scope for the first web prototype

- AI assistant or AI-generated architecture.
- Team collaboration and real-time multiplayer.
- Account system, cloud sync, or hosted backend.
- Billing, subscriptions, or advertisements.
- Automatic full-codebase indexing.
- Full API client comparable to Postman.
- Environment-variable or secret management.
- Plugin marketplace or native mobile application.

Desktop packaging and SQLite are later evaluation items, not current MVP requirements.

## 7. Non-functional requirements

- Clear, beginner-friendly interface.
- Keep dependencies limited.
- Avoid silently overwriting user data when storage is unavailable.
- Keep data exportable.
- Explain errors in a way that helps users recover.
- Consider keyboard access and responsive layouts.
- Never commit secrets, tokens, or personal data.

## 8. Definition of a verified release

A release requires browser checks for create/edit/delete/search, backup/restore, note persistence, graph selection, technology search, milestone management, Storage Health states, responsive navigation, and keyboard interactions. Screen-reader behaviour should be reviewed. Known limitations must be documented before release.
