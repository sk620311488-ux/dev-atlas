# Official MCP Registry registration

DevAtlas uses the namespace `io.github.skdevforge/devatlas`. The npm registry version `@skdevforge/devatlas-cli@0.3.7` is already public. The root `server.json` describes the local stdio server and its required absolute repository path. No remote API, access token, or cloud repository upload is needed.

## Publish

1. Open [Publish DevAtlas to MCP Registry](https://github.com/skdevforge/dev-atlas/actions/workflows/mcp-registry.yml).
2. A reviewed change to `server.json` on `main` triggers registration. It can also be run manually on `main`. The first job checks the npm ownership marker and runs an installed-package MCP smoke test; the second job verifies the pinned official publisher's Sigstore signature, then uses GitHub Actions OIDC to authenticate. No PAT or new npm token is required.
3. After success, verify the matching version through the [public registry API](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.skdevforge%2Fdevatlas).

Registry publication registers only metadata, not a hosted server. Clients still run the npm executable locally and select their own repository path. No repository contents are submitted during registration. Versioned registry metadata is immutable: use a new package and server version for future changes. See [official registry publishing documentation](https://modelcontextprotocol.io/registry/github-actions).
