import {useEffect,useMemo,useRef,useState} from 'react'
import {AUTHORIZED_GRAPH_LIMITS,parseAuthorizedGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'
export function AuthorizedGithubAtlas(){
 const [graph,setGraph]=useState<AuthorizedGithubGraph|null>(null)
 const [notice,setNotice]=useState('')
 const [query,setQuery]=useState('')
 const [selected,setSelected]=useState('')
 const [page,setPage]=useState(0)
 const input=useRef<HTMLInputElement>(null),generation=useRef(0)
 useEffect(()=>()=>{generation.current++},[])
 function clear(){generation.current++;setGraph(null);setNotice('');setQuery('');setSelected('');setPage(0)}
 async function load(file:File|undefined){
  if(!file)return
  clear();const current=generation.current
  try{
   if(file.size>AUTHORIZED_GRAPH_LIMITS.bytes)throw new Error('Graph snapshot exceeds 8 MiB.')
   const result=parseAuthorizedGraph(await file.text())
   if(current!==generation.current)return
   setGraph(result);setSelected(result.files[0]?.path??'');setNotice('Graph loaded locally; credentials and raw source are not in the snapshot.')
  }catch(error){if(current===generation.current)setNotice(error instanceof Error?error.message:'Unable to read the graph.')}
 }
 const files=useMemo(()=>graph?.files.filter(f=>f.path.toLowerCase().includes(query.trim().toLowerCase()))??[],[graph,query])
 const relations=graph?.dependencies.filter(e=>e.from===selected||e.to===selected)??[]
 const nodes=graph?.nodes.filter(n=>n.path===selected)??[]
 const map=useMemo(()=>new Map(graph?.nodes.map(n=>[n.id,n])??[]),[graph])
 const related=graph?.edges.filter(e=>map.get(e.from)?.path===selected||map.get(e.to)?.path===selected)??[]
 return <section className="full-stack-atlas" aria-label="Authorized GitHub graphs">
  <div className="full-stack-toolbar"><div><h2>Authorized GitHub</h2><p>Optional private-repository graph import using a local GitHub App session.</p></div><div className="full-stack-actions"><input ref={input} hidden type="file" accept=".json,application/json" onChange={event=>{void load(event.target.files?.[0]);event.target.value=''}}/><button type="button" className="primary-button" onClick={()=>input.current?.click()}>Open authorized graph</button>{graph&&<button type="button" className="secondary-button" onClick={clear}>Clear graph</button>}</div></div>
  {notice&&<p role="status" className="full-stack-status">{notice}</p>}
  {!graph?<div className="full-stack-pane"><h3>Authorize a repository locally</h3><p>Use your own read-only GitHub App with device flow enabled. The local CLI handles authorization and source analysis; the browser reads only an explicitly imported metadata graph.</p><code>node mcp-server/github-authorized-cli.mjs APP_CLIENT_ID "ABSOLUTE_NEW_GRAPH.json" --consent</code><p>Choose and confirm a repository in the terminal. Open the resulting JSON graph here. No DevAtlas sign-in is required.</p></div>:<>
   <div className="full-stack-pane"><h3>{graph.repository}</h3><p>{graph.branch} · Commit {graph.commit.slice(0,12)} · {graph.files.length} files · {graph.dependencies.length} import edges · {graph.edges.length} inferred cross-layer candidates</p><p>{graph.partial?'Partial scan; file/graph limits or skipped files apply.':'Bounded local snapshot.'} Private path and relationship metadata may be sensitive. No live connection is maintained in this viewer.</p></div>
   <div className="full-stack-columns"><div className="full-stack-pane"><h3>Repository files</h3><label className="full-stack-search">Filter paths<input value={query} onChange={event=>{setQuery(event.target.value);setPage(0)}} placeholder="Search files"/></label><ul className="full-stack-node-list">{files.slice(page*40,page*40+40).map(file=><li key={file.path}><button type="button" aria-pressed={selected===file.path} onClick={()=>setSelected(file.path)}><strong>{file.path}</strong><small>{file.language}</small></button></li>)}</ul>{!files.length&&<p>No matching files.</p>}{files.length>40&&<div className="full-stack-actions"><button className="secondary-button" disabled={page===0} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page+1}</span><button className="secondary-button" disabled={(page+1)*40>=files.length} onClick={()=>setPage(page+1)}>Next</button></div>}</div>
   <div className="full-stack-pane"><h3>Relationships</h3><p>{selected||'Select a file.'}</p><h4>Resolved file imports ({relations.length})</h4><ul className="full-stack-node-list">{relations.slice(0,100).map((relation,i)=><li key={i}><button onClick={()=>setSelected(relation.from===selected?relation.to:relation.from)} type="button"><strong>{relation.from===selected?'→ '+relation.to:'← '+relation.from}</strong><small>Import · {relation.from}:{relation.line}</small></button></li>)}</ul><h4>Architecture nodes ({nodes.length})</h4><ul className="git-history-changes">{nodes.slice(0,100).map(node=><li key={node.id}><span>{node.status}</span><span>{node.label} · {node.line}</span></li>)}</ul><h4>Cross-layer relationships ({related.length})</h4><ul className="full-stack-node-list">{related.slice(0,100).map(edge=><li key={edge.id}><button type="button" onClick={()=>{const from=map.get(edge.from),to=map.get(edge.to);setSelected((from?.path===selected?to?.path:from?.path)??selected)}}><strong>{map.get(edge.from)?.label} → {map.get(edge.to)?.label}</strong><small>{edge.type} · {edge.status} · {edge.path}:{edge.line}</small></button></li>)}</ul>{[relations,nodes,related].some(items=>items.length>100)&&<p>Showing the first 100 items in each list.</p>}</div></div>
  </>}
 </section>
}
