# DevAtlas MCP server

Local read-only stdio server for 27 repository intelligence tools.

From the DevAtlas checkout:

```sh
npm install
npm run mcp:start -- /absolute/path/to/repository
```

Configure your MCP host to run Node with the absolute path to server.mjs and the repository path. No DevAtlas sign-in is needed for local analysis. Enable local commit queries only with the owner-controlled environment variable DEVATLAS_GIT_HISTORY=1. No provider credentials belong in tool arguments.

See [full setup, tool reference and limits](../docs/MCP_AGENT_INTEGRATION.md).
