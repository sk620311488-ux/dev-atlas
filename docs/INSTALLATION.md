# Install DevAtlas

DevAtlas is hosted on GitHub Pages; no separate DevAtlas hosting or account is required for local core features.

## Browser

Open https://skdevforge.github.io/dev-atlas/ and choose **Try in browser**. Projects and imported source stay in the browser's local workspace. The optional waitlist and optional provider connections remain separate.

## Windows desktop (x64)

Download [DevAtlas.Setup.0.3.7.exe](https://github.com/skdevforge/dev-atlas/releases/download/v0.3.7/DevAtlas.Setup.0.3.7.exe) from [GitHub Releases](https://github.com/skdevforge/dev-atlas/releases/tag/v0.3.7). Download the accompanying [SHA256SUMS.txt](https://github.com/skdevforge/dev-atlas/releases/download/v0.3.7/SHA256SUMS.txt) and verify the downloaded file:

```powershell
Get-FileHash .\DevAtlas.Setup.0.3.7.exe -Algorithm SHA256
```

The Windows installer is currently unsigned. SmartScreen can warn when a publisher is unknown. A matching checksum confirms integrity relative to the published checksum but does not establish publisher reputation, signing or safety. Keep Windows security enabled; if your OS or organization blocks the installer, use the browser or Node.js option instead. See [code signing readiness and independent release verification](CODE_SIGNING.md).

## Terminal — Node.js 22 or newer

The public npm registry hosts [@skdevforge/devatlas-cli](https://www.npmjs.com/package/@skdevforge/devatlas-cli) for the **local web workspace and MCP server**. It does not install Electron or the native desktop-only provider flows.

```sh
npm install -g @skdevforge/devatlas-cli
devatlas --version
devatlas web
devatlas mcp "D:/YourProject"
```

The web server binds only to loopback (127.0.0.1:4173) and serves bundled static assets. If the port is occupied, use `devatlas web --port 4180`. Stop with Ctrl+C. MCP uses stdio and requires an explicit absolute local repository path; optional local Git history requires owner-controlled DEVATLAS_GIT_HISTORY=1. See the [MCP reference](MCP_AGENT_INTEGRATION.md).

Run with npm exec (no global installation):

```sh
npx --yes --package=@skdevforge/devatlas-cli devatlas web
```

Alternative versioned GitHub Pages archive: [Tarball](https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-0.3.7.tgz) · [SHA-256 checksum](https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-0.3.7.tgz.sha256). If installing a downloaded archive, verify its checksum before using `npm install -g ./devatlas-cli-0.3.7.tgz`. Installing npm packages still runs trusted code on your machine: review source and dependencies. The web/CLI distribution is v0.3.7; the Windows installer is v0.3.7.

## From source

```sh
git clone https://github.com/skdevforge/dev-atlas.git
cd dev-atlas
npm install
npm run dev
```

Maintainers can build the terminal archive with `npm run build` then `node scripts/package-cli.mjs` (Linux CI). The Pages workflow mirrors the already-published, exact npm registry tarball and checksum; web-only updates do not replace the contents of a published CLI version. Bump the terminal distribution version when changing its published content. Registry v0.3.7 is published; stage and approve new versions using the release workflow. See [npm publishing](NPM_PUBLISHING.md).

### Connect a provider

In the workspace, choose **Connections** (or the Overview connection shortcut). Select **Authorize GitHub**, **Authorize Supabase**, or **Authorize Firebase**. Use a registered GitHub App device flow on Windows or a narrowly scoped, short-lived token where supported. Explicitly consent to the one-repository or one-project read. Successful authorization generates a local metadata graph; returning to Connections clears it. Supabase can show OpenAPI-exposed objects and columns, while Firebase only exposes project ID and state in this release. No shared OAuth clients, service-role keys, or automatic access to project data. Browser provider requests may need the Windows fallback if blocked by CORS.

## Account authorization

Primary account OAuth is available after the owner enables the registered providers. Manual credentials live in Advanced. See [OAuth owner setup](OAUTH_SETUP.md) for the current activation gates.
