import {useEffect,useRef,useState} from 'react'
import {parsePushReport,PUSH_REPORT_BYTES} from '../../lib/intelligence/prePushContract.mjs'
import type {PushReport} from '../../lib/intelligence/prePushContract.mjs'
export function PrePushAtlas(){
 const [report,setReport]=useState<PushReport|null>(null),[notice,setNotice]=useState(''),[role,setRole]=useState<'target'|'baseline'>('target'),[query,setQuery]=useState('')
 const input=useRef<HTMLInputElement>(null),generation=useRef(0)
 useEffect(()=>()=>{generation.current++},[])
 function clear(){generation.current++;setReport(null);setNotice('');setRole('target');setQuery('')}
 async function load(file:File|undefined){
  if(!file)return
  clear();const current=generation.current
  try{
   if(file.size>PUSH_REPORT_BYTES)throw new Error('Report exceeds 4 MiB.')
   const parsed=parsePushReport(await file.text())
   if(current===generation.current)setReport(parsed)
  }catch(error){if(current===generation.current)setNotice(error instanceof Error?error.message:'Unable to read report.')}
 }
 const graph=report?.graphs.find(g=>g.role===role)
 const match=(value:string)=>value.toLowerCase().includes(query.trim().toLowerCase())
 const edges=graph?.relationships.filter(e=>match(e.from)||match(e.to)||match(e.type))??[]
 const changed=report?.changedPaths.filter(match)??[]
 return <section className="full-stack-atlas" aria-label="Pre-push risk advisory">
  <div className="full-stack-toolbar"><div><h2>Pre-push risk</h2><p>Inspect potential impact before a push. Advisory only; no Git actions.</p></div><div className="full-stack-actions"><input ref={input} hidden type="file" accept=".json,application/json" onChange={event=>{void load(event.target.files?.[0]);event.target.value=''}}/><button className="primary-button" onClick={()=>input.current?.click()}>Open advisory report</button>{report&&<button className="secondary-button" onClick={clear}>Clear report</button>}</div></div>
  {notice&&<p role="status" className="full-stack-status">{notice}</p>}
  {!report?<div className="full-stack-pane"><h3>Generate a dry-run report locally</h3><code>node mcp-server/pre-push-advisory-cli.mjs "ABSOLUTE_CHECKOUT" OLD_COMMIT NEW_COMMIT --consent</code><p>Save the JSON output to a local file outside your checkout, then open it here. Use full commit hashes. No account, hook, or network push is needed.</p></div>:<>
   <div className="full-stack-pane"><h3>{report.status==='complete'?'Bounded analysis available':report.status==='partial'?'Partial analysis':'Analysis unavailable'}</h3><p>{report.refChange} · {report.outgoingCommits.length} candidate commits · {report.changedPaths.length} changed paths · Never blocks a push</p><p>Old: {report.oldCommit??'Unavailable'} · New: {report.newCommit??'Unavailable'}</p><p>Static candidates and local commit objects only. This is not a runtime error prediction or confirmation of remote state.</p>{report.reasons.length>0&&<ul>{report.reasons.map((reason,i)=><li key={i}>{reason}</li>)}</ul>}</div>
   <label className="full-stack-search">Filter files or relationships<input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search path or relationship"/></label>
   <div className="full-stack-columns"><div className="full-stack-pane"><h3>Changed paths ({changed.length})</h3><ul className="full-stack-node-list">{changed.slice(0,100).map(p=><li key={p}><button type="button" onClick={()=>setQuery(p)}><strong>{p}</strong><small>{report.unmappedChangedPaths.includes(p)?'Not indexed in either tree':report.endpointChanges.find(c=>c.path===p)?.status??'Commit history'}</small></button></li>)}</ul>{changed.length>100&&<p>First 100 paths; filter for more.</p>}</div>
   <div className="full-stack-pane"><h3>Potential relationships</h3><div className="full-stack-actions">{report.graphs.map(g=><button key={g.role} className="secondary-button" aria-pressed={g.role===role} onClick={()=>setRole(g.role)}>{g.role}</button>)}</div>{graph?<><p>Commit {graph.commit.slice(0,12)} · {graph.indexedFiles} indexed files · {graph.affectedPaths.length} upstream paths · {graph.downstreamContextPaths.length} downstream context paths</p><p>{graph.unresolved.architecture} unresolved architecture candidates; {graph.unresolved.imports} unresolved imports{graph.partial?' · Partial coverage':''}.</p><ul className="full-stack-node-list">{edges.slice(0,100).map((e,i)=><li key={i}><button type="button" onClick={()=>setQuery(e.from)}><strong>{e.from} → {e.to}</strong><small>{e.direction} · {e.type} · {e.status} · {e.path}:{e.line}</small></button></li>)}</ul>{edges.length>100&&<p>First 100 relationships; filter for more.</p>}{edges.length===0&&<p>No matching relationships.</p>}</>:<p>No graph for the selected commit.</p>}</div></div>
  </>}
 </section>
}
