# Local Development Setup

## Requirements

- Node.js **20.19+** or **22.12+**.
- npm (included with Node.js).
- Git (recommended).

Check your installed versions:

```bash
node --version
npm --version
```

## Install and run

Open a terminal in the cloned `dev-atlas` folder:

```bash
npm install
npm run dev
```

Vite prints a local URL (usually `http://localhost:5173`). Open it in your browser.

## Available commands

```bash
npm run dev       # Start the local development server
npm run typecheck # Check TypeScript types
npm run build     # Type-check and create the production build
npm run preview   # Preview the production build locally
```

## Data note

The current prototype stores project data in the browser's local storage. Data is local to the browser profile and device; it is not synced to GitHub or another device. Clearing browser site data may remove it. Do not use this prototype as the only copy of important information.

## Troubleshooting

- If npm reports an unsupported Node version, install a supported Node.js LTS release.
- If dependencies behave unexpectedly, close the dev server, remove `node_modules`, and run `npm install` again.
- Do not delete the lock file once one has been generated; commit it so installs are reproducible.
