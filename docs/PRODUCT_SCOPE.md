# Product Scope

## 1. Product statement

DevAtlas is a local-first visual workspace for developers to organise projects, map technical architecture, collect project knowledge, and understand how the parts of their development work relate to one another.

It is not intended to replace an IDE, Git hosting platform, task manager, or cloud provider.

## 2. Intended users

- Students learning software development.
- Indie developers managing multiple projects.
- Freelancers working across client projects.
- Developers who want a visual overview of their systems.

## 3. Main user problem

A developer's working context is scattered across source-code repositories and local folders, frameworks and services, APIs and databases, architecture diagrams, notes, and project milestones. DevAtlas should make it easier to keep a useful map of this information.

## 4. Core experience

A user opens DevAtlas and sees their projects. They can open a project, record its components and technologies, connect related components on a graph, attach useful notes, and review project milestones.

The first version should make this flow reliable before adding advanced automation.

## 5. MVP modules

### 5.1 Project Hub — first priority

User stories:
- Create a project with a name and description.
- View all projects.
- Edit project details.
- Archive or remove a project after confirmation.
- Open a project workspace.

Acceptance criteria:
- Empty state explains how to create the first project.
- Form fields are validated.
- Project data survives an app restart once persistence is implemented.
- Destructive actions require confirmation.

### 5.2 Atlas Graph — second priority

User stories:
- Add a component/node to a project.
- Give a node a type and description.
- Connect two nodes with a labelled relationship.
- Move nodes around and save the layout.
- Reopen the project and see the saved graph.

Initial node types: Application, Frontend, Backend, Database, API, External service, Library/package, Infrastructure.

Initial relationship types: Calls, Reads from, Writes to, Depends on, Hosted on, Connects to.

Keep the first graph editor basic. Advanced automatic repository analysis is out of scope.

### 5.3 Knowledge Library

- Create project-linked notes.
- Attach notes to graph components.
- Search notes by title and content.
- Support Markdown basics later.

### 5.4 Technology Tracker

- Record technologies used by a project.
- Store category and optional version.
- Avoid trying to detect everything automatically in the MVP.

### 5.5 Timeline

- Record milestones with a title, date, and description.
- Show milestones in chronological order.
- Automatic Git history import is out of scope for the first version.

## 6. Explicitly out of scope for the first release

- AI assistant or AI-generated architecture.
- Team collaboration and real-time multiplayer.
- Complex account system.
- Cloud sync and hosted backend.
- Billing, subscriptions, or advertisements.
- Automatic full-codebase indexing.
- Full API client comparable to Postman.
- Environment variable/secret management.
- Plugin marketplace.
- Mobile application.

These may be reconsidered after the core product is usable.

## 7. Non-functional requirements

- Clear, beginner-friendly interface.
- Avoid unnecessary network requests.
- No secrets stored in source control.
- Data should be exportable before any database migration.
- Keyboard and accessibility basics should be considered from the start.
- Errors should explain what the user can do next.
- Keep dependencies limited and maintainable.

## 8. Success criteria for the first MVP

A new user can launch DevAtlas, create a project, add architecture components, connect them on a graph, attach a note, and close/reopen the app without losing saved work.

The MVP is not complete until this full flow has been tested.
