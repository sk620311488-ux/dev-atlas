# Contributing to DevAtlas

Welcome! DevAtlas is developed in small, understandable steps. The current integration branch is `feat/workspace-recovery`; do not push directly to `main` unless the project owner explicitly changes that rule.

## Before changing code

1. Read `README.md`.
2. Read `PROJECT_STATUS.md`.
3. Read the relevant product and architecture documentation.
4. Inspect the current implementation before editing it.

## Local setup

Requirements: Node.js 22 (or a compatible current release) and npm.

```bash
npm install
npm run dev
```

Vite prints the local URL to open in a browser.

## Checks before submitting

```bash
npm test
npm run typecheck
npm run build
```

Run all three checks after changing application behaviour. GitHub Actions also runs the automated checks for configured branch pushes and pull requests.

## Development principles

- Make one focused change at a time.
- Prefer readable code over clever abstractions.
- Do not add dependencies without a clear reason.
- Do not add AI, cloud services, accounts, or paid APIs to the current MVP.
- Keep UI components separate from data and persistence logic.
- Add or update tests when behaviour changes.
- Update documentation when a command, decision, or feature changes.
- Never commit API keys, passwords, tokens, personal data, or local environment files.
- Do not claim manual verification unless the app was actually exercised in a browser.

## Branch and commit style

Use a focused feature, fix, or documentation branch. Examples:

- `feat/mobile-navigation`
- `feat/storage-recovery`
- `fix/storage-startup`
- `docs/update-readme`

Conventional commit prefixes:

- `feat:` new functionality
- `fix:` bug fix
- `docs:` documentation
- `test:` tests
- `refactor:` code restructuring without intended behaviour change
- `chore:` maintenance

## Definition of done

A change is complete when it meets a clear acceptance criterion, relevant automated checks pass, no unrelated feature was added, documentation/status are updated where needed, and the result has been reviewed in the actual app where applicable.

## Beginner-friendly rule

Explain new tools and commands in documentation. Avoid asking contributors to copy commands they do not understand without explaining what they do.
