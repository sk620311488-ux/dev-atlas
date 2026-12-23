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
 const manifest={name:'@skdevforge/devatlas-cli',version:terminalVersion,description:'DevAtlas local web workspace and read-only MCP server',type:'module',license:'MIT',engines:{node:'>=22'},bin:{devatlas:'cli/devatlas.mjs'},dependencies,repository:{type:'git',url:'git+https://github.com/skdevforge/dev-atlas.git'},files:['web','mcp-server','src/lib','cli','LICENSE','README.md']}
 await writeFile(path.join(stage,'package.json'),JSON.stringify(manifest,null,2)+'\n')
 await writeFile(path.join(stage,'README.md'),'# DevAtlas CLI\nRun devatlas web or devatlas mcp <absolute-repository-path>. See https://github.com/skdevforge/dev-atlas/blob/main/docs/INSTALLATION.md.\n')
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
