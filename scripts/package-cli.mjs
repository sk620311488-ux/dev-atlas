// Called after the production Vite build. Packages only the browser build,
// local MCP/CLI code and licensing information; no workspace or secrets.
import {cp,mkdtemp,mkdir,readFile,writeFile,rename,rm} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {terminalVersion,terminalFilename} from '../src/lib/distribution.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const dist=path.join(root,'dist'),download=path.join(dist,'downloads')
const stage=await mkdtemp(path.join(os.tmpdir(),'devatlas-cli-'))
try{
 await mkdir(download,{recursive:true})
 await cp(dist,path.join(stage,'web'),{recursive:true,filter:p=>p!==download&&!p.startsWith(download+path.sep)})
 const sourceFilter=p=>!p.endsWith('.test.mjs')&&(path.extname(p)===''||p.endsWith('.mjs'))
 await cp(path.join(root,'mcp-server'),path.join(stage,'mcp-server'),{recursive:true,filter:sourceFilter})
 await cp(path.join(root,'src/lib'),path.join(stage,'src/lib'),{recursive:true,filter:sourceFilter})
 await cp(path.join(root,'cli'),path.join(stage,'cli'),{recursive:true,filter:sourceFilter})
 await cp(path.join(root,'LICENSE'),path.join(stage,'LICENSE'))
 const dependencies={}
 for(const name of ['@modelcontextprotocol/server','zod']){
  const pkg=JSON.parse(await readFile(path.join(root,'node_modules',name,'package.json'),'utf8'))
  dependencies[name]=pkg.version
 }
 const manifest={name:'@skdevforge/devatlas-cli',version:terminalVersion,mcpName:'io.github.skdevforge/devatlas',homepage:'https://skdevforge.github.io/dev-atlas/',bugs:{url:'https://github.com/skdevforge/dev-atlas/issues'},keywords:['mcp','code-intelligence','repository','graph','architecture','developer-tools'],publishConfig:{access:'public',registry:'https://registry.npmjs.org/'},description:'DevAtlas local web workspace and read-only MCP server',type:'module',license:'MIT',engines:{node:'>=22'},bin:{devatlas:'cli/devatlas.mjs'},dependencies,repository:{type:'git',url:'git+https://github.com/skdevforge/dev-atlas.git'},files:['web','mcp-server','src/lib','cli','LICENSE','README.md']}
 await writeFile(path.join(stage,'package.json'),JSON.stringify(manifest,null,2)+'\n')
 await writeFile(path.join(stage,'README.md'),'# DevAtlas CLI\n\nLocal-first visual code intelligence and a read-only MCP server with 27 tools.\n\n## Quick start (Node.js 22+)\n\n```sh\ndevatlas web\ndevatlas mcp /absolute/path/to/repository\n```\n\nThe browser workspace runs on loopback; MCP uses stdio and an explicitly chosen local checkout. Git history is opt-in. Static cross-layer edges are inferred, not runtime proof. No native Electron app is included.\n\n[Installation guide](https://github.com/skdevforge/dev-atlas/blob/main/docs/INSTALLATION.md) · [MCP reference](https://github.com/skdevforge/dev-atlas/blob/main/docs/MCP_AGENT_INTEGRATION.md) · [Source](https://github.com/skdevforge/dev-atlas)\n')
 // npm pack runs no lifecycle scripts. Smoke test the staged entrypoint.
 const help=execFileSync(process.execPath,[path.join(stage,'cli/devatlas.mjs'),'--help'],{encoding:'utf8'})
 if(!help.includes('devatlas mcp'))throw new Error('CLI smoke test failed.')
 const version=execFileSync(process.execPath,[path.join(stage,'cli/devatlas.mjs'),'--version'],{encoding:'utf8'}).trim()
 if(version!==terminalVersion)throw new Error('CLI version mismatch.')
 const packed=JSON.parse(execFileSync('npm',['pack','--ignore-scripts','--json','--pack-destination',download],{cwd:stage,encoding:'utf8'}))[0]
 const target=path.join(download,terminalFilename)
 await rename(path.join(download,packed.filename),target)
 const hash=createHash('sha256').update(await readFile(target)).digest('hex')
 await writeFile(target+'.sha256',hash+'  '+terminalFilename+'\n')
 console.log('Packaged '+terminalFilename+' ('+packed.size+' bytes), sha256 '+hash)
}finally{await rm(stage,{recursive:true,force:true})}
