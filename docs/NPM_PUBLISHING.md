# Public npm registry publishing
The public [@skdevforge/devatlas-cli](https://www.npmjs.com/package/@skdevforge/devatlas-cli) package is live. The registry latest-version response confirmed v0.3.7 on 2026-12-25 following [successful staging](https://github.com/skdevforge/dev-atlas/actions/runs/51787379477) and owner approval. The versioned GitHub Pages archive remains an alternative. Future release steps follow.

## First package
1. The account owner creates a free npm account, enables 2FA, and confirms that they control the `skdevforge` scope. The planned package is `@skdevforge/devatlas-cli`. If that scope is unavailable, change the package name before staging and update these instructions.
2. In npm account settings, create a granular access token limited to the owned scope, with package read/write **stage only** access, a short expiry and no 2FA bypass. Never share the token in chat or commit it.
3. In the DevAtlas repository's Actions secrets, add `NPM_STAGE_TOKEN`. Run the manual **Stage DevAtlas CLI on npm** workflow on main. It installs dependencies, tests, builds, packages, runs the real CLI/MCP smoke test, performs a dry run and stages the exact archive.
4. In npm's Staged Packages, review the package and approve using 2FA. Verify the new version and install from a clean environment.
5. Only after confirmation, advertise the registry installation command:
   ```sh
   npm install -g @skdevforge/devatlas-cli
   devatlas web
   ```

The workflow does not automatically publish on pushes; staging does not make the package contents public before owner approval. After first publication, consider configuring an npm trusted publisher for this repository and workflow instead of using a token. See the official [staged publishing](https://docs.npmjs.com/staged-publishing/) and [trusted publishing](https://docs.npmjs.com/trusted-publishers/) guides.

The web/CLI v0.3.7 and Windows v0.3.7 installer are separate distributions. The Pages mirror uses the exact published npm package. No Windows release is created by this workflow.
