// Build text configuration only; never execute commands or modify an MCP client's settings.
export function absoluteMcpPath(value){return typeof value==='string'&&value.length<=4096&&!/[\x00-\x1f\x7f]/.test(value)&&(/^[A-Za-z]:[\\/]/.test(value)||value.startsWith('/')||/^\\\\[^\\]+\\[^\\]+/.test(value))}
export function createMcpConfiguration({client,cliPath,repositoryPath,snapshotPath=''}){
 if(!['vscode','claude','cursor'].includes(client)||!absoluteMcpPath(cliPath)||!absoluteMcpPath(repositoryPath)||snapshotPath&&!absoluteMcpPath(snapshotPath))throw Error('Choose absolute local paths.')
 const server={command:'node',args:[cliPath,'mcp',repositoryPath]}
 if(snapshotPath)server.env={DEVATLAS_AUTHORIZED_GITHUB:'1',DEVATLAS_AUTHORIZED_GITHUB_SNAPSHOT:snapshotPath}
 return JSON.stringify(client==='vscode'?{servers:{devatlas:{type:'stdio',...server}}}:{mcpServers:{devatlas:server}},null,2)
}
