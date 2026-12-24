import {useEffect,useState} from 'react'
import {getDesktopConnections} from '../../lib/desktopConnections'
import {terminalInstall} from '../../lib/distribution.mjs'
import {createMcpConfiguration} from '../../lib/mcpSetup.mjs'
export function McpSetup(){
 const bridge=getDesktopConnections()
 const [client,setClient]=useState<'vscode'|'cursor'|'claude'>('vscode'),[cli,setCli]=useState(''),[repo,setRepo]=useState(''),[snapshot,setSnapshot]=useState(''),[detected,setDetected]=useState(false),[message,setMessage]=useState('')
 function probe(){if(bridge)void bridge.mcpInfo().then(info=>{setCli(info.cliPath);setDetected(info.installed)}).catch(()=>setMessage('CLI location unavailable. Enter the installed CLI path manually.'))}
 useEffect(()=>{probe()},[bridge])
 let config='';try{config=createMcpConfiguration({client,cliPath:cli,repositoryPath:repo,snapshotPath:snapshot})}catch{}
 async function copy(text:string){try{await navigator.clipboard.writeText(text);setMessage('Copied.')}catch{setMessage('Clipboard unavailable. Select and copy the text manually.')}}
 async function choose(kind:'repo'|'cli'){if(!bridge)return;try{const value=kind==='repo'?await bridge.chooseFolder():await bridge.chooseCli();if(value){if(kind==='repo')setRepo(value);else{setCli(value);setDetected(true)}}}catch{setMessage('Unable to open file picker.')}}
 return <section className="full-stack-pane mcp-setup" aria-label="MCP setup"><h3>Connect AI agents (MCP)</h3><p>Local read-only MCP server · 27 tools. No GitHub token or DevAtlas account needed to analyze a local checkout.</p>
  <h4>1. Install the CLI once</h4><p>Requires Node.js 22+ and npm. Run this in your terminal:</p><div className="mcp-copy-row"><code>{terminalInstall}</code><button className="secondary-button" onClick={()=>void copy(terminalInstall)}>Copy install command</button></div>
  {bridge&&<button className="secondary-button" onClick={probe}>Detect installed CLI</button>}{bridge&&<p>{detected?'CLI entry found.':'CLI not detected at the default npm location. Install it or select its entry file.'}</p>}
  <h4>2. Select client and local paths</h4><label className="full-stack-search">MCP client<select value={client} onChange={e=>setClient(e.target.value as typeof client)}><option value="vscode">VS Code</option><option value="cursor">Cursor</option><option value="claude">Claude Desktop</option></select></label>
  <label className="full-stack-search">Local repository path<input value={repo} onChange={e=>setRepo(e.target.value)} placeholder="D:/Projects/my-app"/></label>{bridge&&<button className="secondary-button" onClick={()=>void choose('repo')}>Choose repository folder</button>}
  <label className="full-stack-search">Installed CLI entry path<input value={cli} onChange={e=>{setCli(e.target.value);setDetected(false)}} placeholder="Absolute path to cli/devatlas.mjs"/></label>{bridge&&<button className="secondary-button" onClick={()=>void choose('cli')}>Choose CLI entry</button>}
  <details><summary>Optional: share an exported GitHub graph snapshot</summary><p>Only use an explicit metadata JSON export from Saved graphs. Your MCP client may retain tool results. This does not share tokens or grant network access.</p><label className="full-stack-search">Exported snapshot path<input value={snapshot} onChange={e=>setSnapshot(e.target.value)} placeholder="D:/PrivateExports/devatlas-graph.json"/></label></details>
  <h4>3. Copy configuration</h4><p>{client==='vscode'?'Merge into the servers object of your VS Code mcp.json.':client==='cursor'?'Merge into the mcpServers object of Cursor’s mcp.json.':'Merge into the mcpServers object of claude_desktop_config.json.'} Keep existing entries; restart/reload the client.</p>
  {config?<><textarea aria-label="Generated MCP configuration" readOnly value={config} rows={12}/><button className="primary-button" onClick={()=>void copy(config)}>Copy MCP configuration</button></>:<p>Enter absolute repository and installed CLI paths to generate a valid configuration.</p>}
  {message&&<p role="status">{message}</p>}<a href="https://github.com/skdevforge/dev-atlas/blob/main/docs/MCP_AGENT_INTEGRATION.md" target="_blank" rel="noopener noreferrer">MCP tool and configuration guide ↗</a>
 </section>
}
