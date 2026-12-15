# Contributing to DevAtlas

Welcome! DevAtlas is intentionally developed in small, understandable steps.

## Before changing code

1. Read `README.md`.
2. Read `PROJECT_STATUS.md`.
3. Read the relevant product and architecture documentation.
4. Inspect the current implementation before editing it.

## Development principles

- Make one focused change at a time.
- Prefer readable code over clever abstractions.
- Do not add dependencies without a clear reason.
- Do not add AI, cloud services, accounts, or paid APIs to the MVP.
- Keep UI components separate from data/persistence logic.
- Add or update tests when behaviour changes.
- Update documentation when a command, decision, or feature changes.
- Never commit API keys, passwords, tokens, personal data, or local environment files.

## Suggested branch and commit style

Use short descriptive branches, for example:
- `feat/project-create`
- `feat/atlas-node-editor`
- `fix/project-validation`
- `docs/update-roadmap`

Use conventional commit prefixes:
- `feat:` new functionality
- `fix:` bug fix
- `docs:` documentation
- `test:` tests
- `refactor:` code restructuring without intended behaviour change
- `chore:` maintenance

## Definition of done

A change is complete when it meets a clear acceptance criterion, relevant checks pass, no unrelated feature was added, docs/status are updated where needed, and the result has been reviewed in the actual app where applicable.

## Beginner-friendly rule

Explain new tools and commands in the documentation. Avoid asking contributors to copy commands they do not understand without explaining what those commands do.
