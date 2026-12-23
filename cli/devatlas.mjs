#!/usr/bin/env node
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {startLocalWeb} from './localWeb.mjs'

const [command,...args]=process.argv.slice(2)
if(command==='web'){
 const port=args.length===0?4173:args.length===2&&args[0]==='--port'?Number(args[1]):NaN
 if(!Number.isInteger(port)||port<1024||port>65535){console.error('Usage: devatlas web [--port 1024-65535]');process.exitCode=2}
 else {
  try{await startLocalWeb({root:fileURLToPath(new URL('../web/',import.meta.url)),port});console.log('DevAtlas local workspace: http://127.0.0.1:'+port+'/#workspace')}
  catch(error){console.error('Unable to start the local workspace:',error.message);process.exitCode=1}
 }
}else if(command==='mcp'){
 const root=args[0]||process.env.DEVATLAS_REPOSITORY_PATH
 if(args.length>1||!root||!path.isAbsolute(root)){console.error('Usage: devatlas mcp <absolute-repository-path>');process.exitCode=2}
 else {
  process.argv=[process.execPath,'devatlas-mcp',root]
  await import('../mcp-server/server.mjs')
 }
}else if(command==='--version'||command==='-v'){
 const {readFile}=await import('node:fs/promises')
 const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'))
 console.log(pkg.version)
}else{
 console.log('DevAtlas CLI — local browser workspace and MCP server\n\n  devatlas web [--port 4173]\n  devatlas mcp <absolute-repository-path>\n  devatlas --version\n\nGit history tools are opt-in (DEVATLAS_GIT_HISTORY=1).')
 if(command&&command!=='--help'&&command!=='-h')process.exitCode=2
}
