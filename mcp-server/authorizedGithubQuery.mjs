import {lstat,open} from 'node:fs/promises'
import path from 'node:path'
import {AUTHORIZED_GRAPH_LIMITS,parseAuthorizedGraph} from '../src/lib/intelligence/authorizedGithubContract.mjs'
export async function readAuthorizedGithubGraph({enabled=false,snapshotPath,limit=100}={}){
 if(enabled!==true)throw new Error('Authorized GitHub graph exposure requires DEVATLAS_AUTHORIZED_GITHUB=1 in the local MCP process.')
 if(typeof snapshotPath!=='string'||!path.isAbsolute(snapshotPath))throw new Error('Configure an explicit local graph snapshot file.')
 if(!Number.isInteger(limit)||limit<1||limit>200)throw new Error('Graph limit must be 1–200.')
 const info=await lstat(snapshotPath)
 if(!info.isFile()||info.isSymbolicLink()||info.size>AUTHORIZED_GRAPH_LIMITS.bytes)throw new Error('Expected a bounded regular graph snapshot file.')
 const handle=await open(snapshotPath,'r')
 let graph
 try{
  const actual=await handle.stat()
  if(!actual.isFile()||actual.ino!==info.ino||actual.dev!==info.dev||actual.size!==info.size)throw new Error('Graph snapshot changed while opening.')
  const buffer=Buffer.alloc(info.size+1);const {bytesRead}=await handle.read(buffer,0,buffer.length,0)
  if(bytesRead!==info.size)throw new Error('Graph snapshot changed during read.')
  graph=parseAuthorizedGraph(buffer.subarray(0,bytesRead).toString('utf8'))
 }finally{await handle.close()}
 const files=graph.files.slice(0,limit),paths=new Set(files.map(f=>f.path))
 const nodes=graph.nodes.filter(n=>paths.has(n.path)).slice(0,limit),ids=new Set(nodes.map(n=>n.id))
 const dependencies=graph.dependencies.filter(e=>paths.has(e.from)&&paths.has(e.to)).slice(0,limit)
 const edges=graph.edges.filter(e=>ids.has(e.from)&&ids.has(e.to)&&paths.has(e.path)).slice(0,limit)
 return {...graph,files,nodes,edges,dependencies,partial:graph.partial||files.length<graph.files.length||nodes.length<graph.nodes.length||edges.length<graph.edges.length||dependencies.length<graph.dependencies.length}
}
