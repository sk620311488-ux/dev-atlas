import {getDesktopConnections} from '../../lib/desktopConnections'
import type {SavedGraph} from '../../lib/desktopConnections'
import {RepositoryOverviewGraph} from './RepositoryOverviewGraph'
import {RepositoryArchitecture} from './RepositoryArchitecture'
import {classifyRepositoryLayers} from '../../lib/intelligence/repositoryLayers.mjs'
import {GithubConnectPanel} from './GithubConnectPanel'
import {useEffect,useMemo,useRef,useState} from 'react'
import {AUTHORIZED_GRAPH_LIMITS,parseAuthorizedGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'
export function AuthorizedGithubAtlas({mode='connections',onIdentity}:{mode?:'code'|'full-stack'|'connections';onIdentity?:(identity:string)=>void}={}){
 const bridge=getDesktopConnections()
 const [saved,setSaved]=useState<SavedGraph[]>([]),[savedId,setSavedId]=useState(''),[autoSave,setAutoSave]=useState(()=>{try{return localStorage.getItem('devatlas.desktop.autosave')!=='off'}catch{return true}})
 const [graph,setGraph]=useState<AuthorizedGithubGraph|null>(null)
 const [notice,setNotice]=useState('')
 const [query,setQuery]=useState('')
 const [selected,setSelected]=useState('')
 const [page,setPage]=useState(0)
 const [view,setView]=useState<'modules'|'files'|'module'|'focus'>('modules')
 const [layer,setLayer]=useState('all')
 const input=useRef<HTMLInputElement>(null),generation=useRef(0)
 useEffect(()=>{onIdentity?.(graph?graph.repository+' · '+graph.commit.slice(0,8):'')},[graph,onIdentity])
 useEffect(()=>{
  let alive=true;const current=generation.current
  if(bridge)void bridge.graphList().then(async items=>{
   if(!alive||current!==generation.current)return
   setSaved(items);if(!items.length)return
   setSavedId(items[0].id)
   const result=await bridge.graphLoad({id:items[0].id})
   if(alive&&current===generation.current){setGraph(result);setNotice('Last saved graph opened locally. No GitHub login required.')}
  }).catch(()=>{if(alive&&current===generation.current)setNotice('Windows saved graph storage is unavailable or could not be opened.')})
  return()=>{alive=false;generation.current++}
 },[bridge])
 async function refreshSaved(){if(bridge){const items=await bridge.graphList();setSaved(items);return items}return []}
 async function openLocal(id:string){if(!bridge||!id)return;clear();const current=generation.current;try{const result=await bridge.graphLoad({id});if(current===generation.current){setGraph(result);setNotice('Saved graph opened locally (pinned commit).')}}catch{if(current===generation.current)setNotice('Could not open saved graph.')}}
 async function saveGraph(result:AuthorizedGithubGraph){if(!bridge)return;const current=generation.current;try{const item=await bridge.graphSave(result);if(current!==generation.current)return;await refreshSaved();setSavedId(item.id);setNotice('Graph saved in encrypted Windows storage.')}catch{if(current===generation.current)setNotice('Graph imported, but local save failed. Check secure storage or remove an old saved graph.')}} 
 function imported(result:AuthorizedGithubGraph){clear();setGraph(result);setNotice('Graph imported from an authorized repository; source and token are not included.');if(bridge&&autoSave)void saveGraph(result)}
 async function deleteLocal(){if(!bridge||!savedId||!window.confirm('Delete this local graph snapshot? The GitHub repository will not be changed.'))return;try{await bridge.graphDelete({id:savedId});const items=await refreshSaved();setSavedId(items[0]?.id??'');setNotice('Saved snapshot deleted.')}catch{setNotice('Unable to delete saved graph.')}}
 async function exportLocal(){if(!bridge||!savedId||!window.confirm('Export this metadata as an unencrypted JSON file? Repository paths may be private. Share only with trusted MCP clients.'))return;try{const path=await bridge.exportGraph({id:savedId});if(path)setNotice('Exported MCP snapshot: '+path)}catch{setNotice('Unable to export graph.')}}

 function clear(){generation.current++;setGraph(null);setNotice('');setQuery('');setSelected('');setPage(0);setLayer('all');setView('modules')}
 async function load(file:File|undefined){
  if(!file)return
  clear();const current=generation.current
  try{
   if(file.size>AUTHORIZED_GRAPH_LIMITS.bytes)throw new Error('Graph snapshot exceeds 8 MiB.')
   const result=parseAuthorizedGraph(await file.text())
   if(current!==generation.current)return
   setGraph(result);setSelected('');setNotice('Graph loaded locally; credentials and raw source are not in the snapshot.')
  }catch(error){if(current===generation.current)setNotice(error instanceof Error?error.message:'Unable to read the graph.')}
 }
 function focusFile(path:string){setSelected(path);setView('focus')}
 const layers=useMemo(()=>graph?classifyRepositoryLayers(graph):null,[graph])
 const files=useMemo(()=>graph?.files.filter(f=>{const kind=layers?.byPath.get(f.path);return f.path.toLowerCase().includes(query.trim().toLowerCase())&&(layer==='all'||kind===layer||(kind==='both'&&(layer==='frontend'||layer==='backend')))})??[],[graph,query,layer,layers])
 const relations=graph?.dependencies.filter(e=>e.from===selected||e.to===selected)??[]
 const nodes=graph?.nodes.filter(n=>n.path===selected)??[]
 const map=useMemo(()=>new Map(graph?.nodes.map(n=>[n.id,n])??[]),[graph])
 const related=graph?.edges.filter(e=>map.get(e.from)?.path===selected||map.get(e.to)?.path===selected)??[]
 return <section className="full-stack-atlas" aria-label="Authorized GitHub graphs">
  <div className="full-stack-toolbar"><div><h2>{mode==='code'?'Private GitHub repository':mode==='full-stack'?'Connected repository architecture':'Repository authorization'}</h2><p>Authorize and select an accessible repository. The selected commit is analyzed read-only.</p></div><div className="full-stack-actions"><input ref={input} hidden type="file" accept=".json,application/json" onChange={event=>{void load(event.target.files?.[0]);event.target.value=''}}/><button type="button" className="secondary-button" onClick={()=>input.current?.click()}>Open saved graph</button>{graph&&<button type="button" className="secondary-button" onClick={clear}>Clear graph</button>}</div></div>
  {bridge&&<section className="full-stack-pane desktop-graph-library" aria-label="Saved repository graphs"><h3>Saved graphs</h3><p>Windows stores metadata only, encrypted for this Windows profile. Open graphs offline without signing in.</p><label className="connection-consent"><input type="checkbox" checked={autoSave} onChange={e=>{setAutoSave(e.target.checked);try{localStorage.setItem('devatlas.desktop.autosave',e.target.checked?'on':'off')}catch{}}}/> Automatically save imported graphs</label>
    {saved.length?<><label className="full-stack-search">Saved repository<select value={savedId} onChange={e=>setSavedId(e.target.value)}>{saved.map(item=><option key={item.id} value={item.id}>{item.repository} · {item.branch} · {item.files} files · {item.commit.slice(0,8)}</option>)}</select></label><div className="full-stack-actions"><button className="secondary-button" onClick={()=>void openLocal(savedId)} disabled={!savedId}>Open saved repository</button><button className="secondary-button" onClick={()=>void exportLocal()} disabled={!savedId}>Export for MCP</button><button className="secondary-button" onClick={()=>void deleteLocal()} disabled={!savedId}>Delete saved snapshot</button></div></>:<p>No saved repository graphs yet.</p>}{graph&&!autoSave&&<button className="secondary-button" onClick={()=>void saveGraph(graph)}>Save current graph</button>}</section>}
  {notice&&<p role="status" className="full-stack-status">{notice}</p>}
  <details className="connection-auth-details" open={!graph}><summary>GitHub connection &amp; repository selection</summary><GithubConnectPanel onResetGraph={clear} onGraph={imported}/></details>
  {!graph?null:<>
   <div className="full-stack-pane"><h3>{graph.repository}</h3><p>{graph.branch} · Commit {graph.commit.slice(0,12)} · {graph.files.length} files · {graph.dependencies.length} import edges · {graph.edges.length} inferred cross-layer candidates</p><p>{graph.partial?'Partial scan; file/graph limits or skipped files apply.':'Bounded local snapshot.'} Private path and relationship metadata may be sensitive. Source is not stored in this graph. {bridge?'Sign-out removes remembered credentials; saved graphs remain available offline.':'Share this connected graph between Code Atlas and Full-stack Atlas; disconnect or leave the graph tools to clear authorization.'}</p></div>
   {mode==='full-stack'&&<RepositoryArchitecture key={'architecture:'+graph.repository+':'+graph.commit} graph={graph} onSelectFile={focusFile} showBackend={false}/>}
   <RepositoryOverviewGraph key={"overview:"+graph.repository+":"+graph.commit} graph={graph} layers={layers!.byPath} selected={selected} mode={view} onMode={setView} onSelect={focusFile}/>
   {mode==='connections'&&<RepositoryArchitecture key={'architecture:'+graph.repository+':'+graph.commit} graph={graph} onSelectFile={focusFile}/>}
   <div className="full-stack-columns"><div className="full-stack-pane"><h3>Repository files</h3><label className="full-stack-search">Application layer<select value={layer} onChange={e=>{setLayer(e.target.value);setPage(0)}}><option value="all">All files</option><option value="frontend">Frontend</option><option value="backend">Backend</option><option value="unclassified">Unclassified</option></select></label><label className="full-stack-search">Filter paths<input value={query} onChange={event=>{setQuery(event.target.value);setPage(0)}} placeholder="Search files"/></label><ul className="full-stack-node-list">{files.slice(page*40,page*40+40).map(file=><li key={file.path}><button type="button" aria-pressed={selected===file.path} onClick={()=>focusFile(file.path)}><strong>{file.path}</strong><small><span className="repository-layer-tag" data-repo-layer={layers?.byPath.get(file.path)}>{layers?.byPath.get(file.path)}</span> · {file.language}</small></button></li>)}</ul>{!files.length&&<p>No matching files.</p>}{files.length>40&&<div className="full-stack-actions"><button className="secondary-button" disabled={page===0} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page+1}</span><button className="secondary-button" disabled={(page+1)*40>=files.length} onClick={()=>setPage(page+1)}>Next</button></div>}</div>
   <div className="full-stack-pane"><h3>Relationships</h3><p>{selected||'Select a file.'}</p><h4>Resolved file imports ({relations.length})</h4><ul className="full-stack-node-list">{relations.slice(0,100).map((relation,i)=><li key={i}><button onClick={()=>focusFile(relation.from===selected?relation.to:relation.from)} type="button"><strong>{relation.from===selected?'→ '+relation.to:'← '+relation.from}</strong><small>Import · {relation.from}:{relation.line}</small></button></li>)}</ul><h4>Architecture nodes ({nodes.length})</h4><ul className="git-history-changes">{nodes.slice(0,100).map(node=><li key={node.id}><span>{node.status}</span><span>{node.label} · {node.line}</span></li>)}</ul><h4>Cross-layer relationships ({related.length})</h4><ul className="full-stack-node-list">{related.slice(0,100).map(edge=><li key={edge.id}><button type="button" onClick={()=>{const from=map.get(edge.from),to=map.get(edge.to);focusFile((from?.path===selected?to?.path:from?.path)??selected)}}><strong>{map.get(edge.from)?.label} → {map.get(edge.to)?.label}</strong><small>{edge.type} · {edge.status} · {edge.path}:{edge.line}</small></button></li>)}</ul>{[relations,nodes,related].some(items=>items.length>100)&&<p>Showing the first 100 items in each list.</p>}</div></div>
  </>}
 </section>
}
