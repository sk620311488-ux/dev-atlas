# Product Scope

## 1. Product statement

DevAtlas is a local-first workspace for developers to organise projects, understand the technologies used by each project, and keep related technical notes in one place.

It is not an IDE, Git hosting platform, cloud provider, or replacement for a full task manager.

## 2. Intended users

- Students learning software development.
- Indie developers managing multiple projects.
- Freelancers working across client projects.
- Developers who want a compact overview of their projects and technology choices.

## 3. Problem to solve

Development context is spread across repositories, project folders, technology lists, and personal notes. DevAtlas aims to provide one understandable workspace that connects these pieces without requiring an AI service or hosted backend.

## 4. Current implemented experience

The current web prototype includes:

- **Project Hub:** create, edit, delete, search, and view project records.
- **Project backup:** export and validated restore of project records using versioned JSON.
- **Atlas Graph:** a read-only SVG view connecting projects to the technologies listed in their records.
- **Knowledge Library:** create, edit, delete, and search technical notes linked to projects.
- **Technology Tracker:** derive a searchable inventory of technologies and show which projects use them.
- **Local storage feedback:** show when project persistence fails or browser storage is unavailable.

The graph currently maps project-to-technology relationships. It does not yet support arbitrary architecture nodes, custom edges, or saved graph layouts.

## 5. MVP requirements and boundaries

### 5.1 Project Hub

- Create a project with a name, description, status, and technology list.
- View, search, edit, and delete projects.
- Preserve project identity when editing.
- Confirm before deleting.
- Store project records in browser local storage.
- Show a visible warning when persistence fails.
- Treat unreadable or malformed saved data as unknown, not as a new workspace.
- Use starter examples only when storage confirms that this is a new workspace.

### 5.2 Project backup and restore

- Export project records as versioned JSON.
- Validate app identity, schema version, timestamps, project fields, and duplicate IDs before restore.
- Limit imports to 5 MB.
- Ask before replacing the current project list.
- Preserve an intentionally empty restored workspace.
- Future improvement: include Knowledge Library notes in a combined backup.

### 5.3 Atlas Graph

- Derive project and technology nodes from Project Hub data.
- Draw connections from each project to its listed technologies.
- Allow a project to be selected to highlight its connections.
- Keep the first version read-only and avoid introducing a graph dependency.

Future scope may include user-defined architecture components and relationships, but that is not part of the current implementation.

### 5.4 Knowledge Library

- Create, edit, delete, and search notes by title and content.
- Link notes to existing projects.
- Keep notes if a linked project is deleted and label them as unlinked.
- Store notes separately from project records.
- Show a warning when note persistence fails.
- Treat unreadable or malformed saved notes as an unsafe startup state and skip automatic writes.

### 5.5 Technology Tracker

- Derive a unique technology inventory from project technology lists.
- Group names case-insensitively.
- Show the projects using each technology.
- Provide basic category labels and search.
- Avoid maintaining a duplicate technology database.

### 5.6 Timeline — planned

- Record milestones with a title, date, and description.
- Show milestones chronologically.
- Do not begin implementation until the existing modules have been reviewed and tested.

## 6. Explicitly out of scope for the first web prototype

- AI assistant or AI-generated architecture.
- Team collaboration and real-time multiplayer.
- Account system.
- Cloud sync or hosted backend.
- Billing, subscriptions, or advertisements.
- Automatic full-codebase indexing.
- Full API client comparable to Postman.
- Environment-variable or secret management.
- Plugin marketplace.
- Mobile application.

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

A release requires more than a successful build. The complete project workflow must be checked in a browser, including create/edit/delete/search, backup/restore, note persistence, graph selection, technology search, responsive layouts, and keyboard interactions. Known limitations must be documented before release.
