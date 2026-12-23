// Regenerate the small, illustrative GIF from the real analyzer. Requires
// Inkscape + ImageMagick (only for asset generation, not the app build).
import {analyzeFullStackArchitecture} from '../src/lib/intelligence/fullStackArchitecture.mjs'
import {createArchitectureQueries} from '../src/lib/intelligence/architectureQueries.mjs'
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import os from 'node:os'
import path from 'node:path'
const fixture=[
 {path:'web/client.js',content:"fetch('/users');"},
 {path:'server/routes.js',content:"import {loadUsers} from './service.js'; app.get('/users', handleUsers); function handleUsers(){return loadUsers()}"},
 {path:'server/service.js',content:"export function loadUsers(){return db.from('users')}"},
 {path:'db/schema.sql',content:"CREATE TABLE public.users(id integer);"},
]
const result=createArchitectureQueries(analyzeFullStackArchitecture(fixture)).traceFrontendToDatabase({filePath:'web/client.js'})
const chain=result.data.paths[0]
if(!chain||chain.nodes.length!==5)throw new Error('Expected the actual five-node source-backed sample path.')
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const labels=['FRONTEND','API ROUTE','HANDLER','SERVICE','DATABASE']
const colors=['#86b7eb','#b9a9e6','#e3bd84','#e3bd84','#82c898']
const positions=[[40,128],[364,128],[688,128],[688,306],[364,306]]
const arrows=['M 312 194 H 364','M 636 194 H 688','M 824 260 V 306','M 688 372 H 636']
const short=['client.js:1','routes.js:1','routes.js:1','service.js:1','schema.sql:1']
const captions=['Literal fetch → matched API route','Route → uniquely named handler','Handler → explicit imported service','Service → unique declared SQL table','Complete candidate path · inferred, not runtime-observed']
const tmp=await mkdtemp(path.join(os.tmpdir(),'devatlas-demo-'))
const out=fileURLToPath(new URL('../public/demo/',import.meta.url))
await mkdir(out,{recursive:true})
try{
 for(let frame=0;frame<5;frame++){
  const active=Math.min(frame,4)
  const dots=Array.from({length:54},(_,i)=>'<circle cx="'+(36+i%18*54)+'" cy="'+(112+Math.floor(i/18)*160)+'" r="1.1" fill="#334252"/>').join('')
  const lines=arrows.map((d,i)=>'<path d="'+d+'" stroke="'+(i<active?'#b8d881':'#43596b')+'" stroke-width="'+(i<active?3:2)+'" fill="none" marker-end="url(#arrow)"/>').join('')
  const cards=chain.nodes.map((n,i)=>{
   const [x,y]=positions[i],c=colors[i],selected=i===active,visited=i<=active
   return `<g transform="translate(${x} ${y})"><rect width="272" height="132" rx="12" fill="${selected?'#293e4b':'#1a2937'}" stroke="${selected?c:'#394a5a'}" stroke-width="${selected?2.5:1}"/><rect x="0" y="9" height="114" width="4" rx="2" fill="${c}"/><circle cx="19" cy="23" r="4" fill="${c}"/><text x="31" y="27" font-size="13" font-weight="bold" fill="${c}">${labels[i]}</text><text x="19" y="65" font-size="24" font-weight="bold" fill="#edf2f7">${escape(n.label)}</text><text x="19" y="93" font-size="15" font-family="monospace" fill="#b1c2d0">${short[i]}</text><text x="19" y="114" font-size="11" fill="${visited?'#c1dba0':'#9bafbf'}">${visited?'SOURCE EVIDENCE':'STATIC CANDIDATE'}</text></g>`
  }).join('')
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600" viewBox="0 0 1000 600"><defs><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#253543"/></pattern><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7 Z" fill="#8eafbd"/></marker></defs><rect width="1000" height="600" fill="#111c27"/><rect x="0" y="81" width="1000" height="389" fill="url(#grid)"/><g font-family="DejaVu Sans, sans-serif"><rect x="27" y="22" width="37" height="37" rx="8" fill="#c2e580"/><text x="37" y="49" font-size="24" font-weight="bold" fill="#192817">D</text><text x="76" y="44" font-weight="bold" font-size="25" fill="#eef3f7">Full-stack Atlas</text><text x="76" y="64" font-size="13" fill="#a6b8c7">SOURCE-BACKED SAMPLE REPOSITORY</text><text x="958" y="45" text-anchor="end" font-size="14" fill="#b3d68b">5 nodes · 4 inferred edges</text><line x1="24" y1="81" x2="976" y2="81" stroke="#324352"/>${dots}${lines}${cards}<rect x="27" y="476" width="946" height="97" rx="11" fill="#192a37" stroke="#3a4c58"/><text x="49" y="503" font-size="12" font-weight="bold" fill="#a9c987">TRACE FRONTEND → DATABASE</text><text x="49" y="536" font-size="22" font-weight="bold" fill="#eef3f8">${captions[frame]}</text><text x="49" y="557" font-size="13" fill="#b6c5d1">DevAtlas MCP · trace_frontend_to_database</text><text x="949" y="536" text-anchor="end" fill="#a9c987" font-size="19">${frame+1} / 5</text></g></svg>`
  const svgPath=path.join(tmp,frame+'.svg'),pngPath=path.join(tmp,frame+'.png')
  await writeFile(svgPath,svg)
  execFileSync('inkscape',[svgPath,'--export-filename='+pngPath],{stdio:'ignore'})
 }
 // The paused poster is a single real trace frame, not a hidden animated GIF.
 execFileSync('convert',[path.join(tmp,'4.png'),'-strip','-colors','64','PNG8:'+path.join(out,'devatlas-dark-demo.png')])
 execFileSync('convert',['-delay','145',...Array.from({length:5},(_,i)=>path.join(tmp,i+'.png')),'-loop','0','-layers','Optimize','-colors','64','-strip',path.join(out,'devatlas-dark-demo.gif')])
}finally{await rm(tmp,{recursive:true,force:true})}
