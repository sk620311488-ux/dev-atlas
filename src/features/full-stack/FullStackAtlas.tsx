import {useGraphGate} from '../account/GraphAccountGate'
import { focusedArchitecturePath } from '../../lib/intelligence/focusedArchitecturePath.mjs'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FULL_STACK_LIMITS, isFullStackSourcePath } from '../../lib/intelligence/fullStackArchitecture.mjs'
import type { FullStackFile, FullStackResult } from '../../lib/intelligence/fullStackArchitecture.mjs'

const layers = [
  ['api-client-call','API clients'],
  ['edge-function-call','Edge invocations'],
  ['database-client-call','Database clients'],
  ['backend-route','Routes'],
  ['edge-function','Edge Functions'],
  ['backend-handler','Handlers'],
  ['backend-service','Services'],
  ['database-object','SQL objects'],
] as const

export function FullStackAtlas({dark=false}:{dark?:boolean}) {
  const gate = useGraphGate()
  const [result,setResult] = useState<FullStackResult|null>(null)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const [query,setQuery] = useState('')
  const [selected,setSelected] = useState('')
  const [layer,setLayer] = useState('')
  const [page,setPage] = useState(0)
  const activeWorker = useRef<Worker|null>(null)
  const run = useRef(0)
  const directoryInput = useRef<HTMLInputElement|null>(null)
  const filesInput = useRef<HTMLInputElement|null>(null)
  useEffect(()=>{
    directoryInput.current?.setAttribute('webkitdirectory','')
    return ()=>{run.current++;activeWorker.current?.terminate()}
  },[])

  const nodeMap = useMemo(()=>new Map(result?.nodes.map(node=>[node.id,node])??[]),[result])
  const visible = useMemo(()=> {
    const term=query.trim().toLowerCase()
    return (result?.nodes??[]).filter(node=>(!layer||node.type===layer)&&(!term||[node.label,node.evidence.path].some(value=>value.toLowerCase().includes(term))))
  },[result,query,layer])
  const node = nodeMap.get(selected)
  const focusedPath = useMemo(()=>focusedArchitecturePath(result,selected),[result,selected])
  const neighbors = useMemo(()=>result?.edges.filter(edge=>edge.from===selected||edge.to===selected)??[],[result,selected])

  function clear() {
    run.current++
    activeWorker.current?.terminate()
    activeWorker.current=null
    setResult(null);setBusy(false);setMessage('');setSelected('');setQuery('');setLayer('');setPage(0)
  }

  async function analyze(list:File[]) {
    if(!list?.length)return
    clear()
    const generation=run.current
    setBusy(true);setMessage('Reading selected source files locally…')
    const sources:FullStackFile[]=[]
    let bytes=0, skipped=0
    try {
      for(const file of Array.from(list)) {
        if(generation!==run.current)return
        const path=(file.webkitRelativePath||file.name).replace(/\\/g,'/')
        if(!isFullStackSourcePath(path)||file.size>FULL_STACK_LIMITS.fileBytes||sources.length>=FULL_STACK_LIMITS.files||bytes+file.size>FULL_STACK_LIMITS.totalBytes) {skipped++;continue}
        try {const content=await file.text();sources.push({path,content});bytes+=file.size}
        catch {skipped++}
      }
      if(generation!==run.current)return
      if(!sources.length){setBusy(false);setMessage('No supported JavaScript, TypeScript, Dart or SQL files could be read.');return}
      setMessage('Analyzing source relationships…')
      const worker=new Worker(new URL('./fullStack.worker.ts',import.meta.url),{type:'module'})
      activeWorker.current=worker
      worker.onmessage=(event:MessageEvent<{result?:FullStackResult;error?:string}>)=>{
        worker.terminate()
        if(generation!==run.current)return
        activeWorker.current=null;setBusy(false)
        if(event.data.result){setResult(event.data.result);setMessage(skipped?('Analysis finished. '+skipped+' selected files were skipped by filters or limits.'):'Analysis finished. Source was not uploaded.')}
        else setMessage(event.data.error||'Analysis failed.')
      }
      worker.onerror=()=>{
        worker.terminate()
        if(generation!==run.current)return
        activeWorker.current=null;setBusy(false);setMessage('Local analysis worker failed. Try fewer files.')
      }
      worker.postMessage(sources)
    } catch {
      if(generation===run.current){activeWorker.current?.terminate();activeWorker.current=null;setBusy(false);setMessage('Unable to read the selected files.')}
    }
  }

  return (
    <section className={dark?"full-stack-atlas full-stack-dark":"full-stack-atlas"} aria-label="Full-stack architecture">
      <div className="full-stack-toolbar">
        <div><h2>Full-stack architecture</h2><p>Trace API requests, backend functions and SQL objects without uploading source.</p></div>
        <div className="full-stack-actions">
          <input ref={directoryInput} type="file" multiple hidden onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';if(files.length)gate('Full-stack Atlas',()=>void analyze(files))}} />
          <input ref={filesInput} type="file" multiple accept=".js,.jsx,.mjs,.cjs,.ts,.tsx,.dart,.sql" hidden onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';if(files.length)gate('Full-stack Atlas',()=>void analyze(files))}} />
          <button type="button" className="primary-button" disabled={busy} onClick={()=>gate('Full-stack Atlas',()=>directoryInput.current?.click())}>Choose repository folder</button>
          <button type="button" className="secondary-button" disabled={busy} onClick={()=>gate('Full-stack Atlas',()=>filesInput.current?.click())}>Choose files</button>
          {(busy||result)&&<button type="button" className="secondary-button" onClick={clear}>{busy?'Cancel':'Clear analysis'}</button>}
        </div>
      </div>
      {message&&<p role="status" className="full-stack-status">{message}</p>}
      {result&&<>
        <div className="full-stack-layers" aria-label="Architecture layers">
          {layers.map(([type,label])=><button type="button" key={type} data-layer={type} aria-pressed={layer===type} onClick={()=>{setLayer(layer===type?'':type);setPage(0)}}><strong>{result.nodes.filter(item=>item.type===type).length}</strong><span>{label}</span></button>)}
        </div>
        <p className="full-stack-status">{result.summary.sourceFiles} source files · {result.summary.edges} inferred relationships · {result.summary.unresolved} unresolved · {result.summary.skippedFiles} analyzer-skipped files{result.summary.truncated?' · Analysis limits reached':''}</p>
        {focusedPath.nodes.length>0&&<div className="full-stack-pane full-stack-path"><h3>Focused architecture path</h3><p>One bounded candidate path around the selected node. Select any node to inspect its evidence and other relationships.</p><div className="layer-path-scroll" aria-label="Connected architecture nodes">{focusedPath.nodes.map((item,index)=><div className="layer-path-step" key={item.id}>{index>0&&<span className="layer-path-edge" title={focusedPath.edges[index-1].type} aria-label={focusedPath.edges[index-1].type}>→</span>}<button type="button" data-layer={item.type} aria-pressed={selected===item.id} onClick={()=>setSelected(item.id)}><small>{layers.find(([type])=>type===item.type)?.[1]??item.type}</small><strong>{item.label}</strong><small>{item.evidence.path}:{item.evidence.lineStart}</small></button></div>)}</div></div>}
        <div className="full-stack-columns">
          <div className="full-stack-pane">
            <h3>Architecture nodes</h3>
            <label className="full-stack-search">Filter nodes<input value={query} onChange={event=>{setQuery(event.target.value);setPage(0)}} placeholder="Name or source path" /></label>
            {visible.length===0&&<p>No matching architecture nodes.</p>}
            <ul className="full-stack-node-list">{visible.slice(page*50,page*50+50).map(item=><li key={item.id}><button type="button" data-layer={item.type} aria-pressed={selected===item.id} onClick={()=>setSelected(item.id)}><strong>{item.label}</strong><small>{item.evidence.path}:{item.evidence.lineStart}</small><small>{item.type} · {item.evidence.status}</small></button></li>)}</ul>
            {visible.length>50&&<div className="full-stack-actions"><button type="button" className="secondary-button" disabled={page===0} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page+1} of {Math.ceil(visible.length/50)}</span><button type="button" className="secondary-button" disabled={(page+1)*50>=visible.length} onClick={()=>setPage(page+1)}>Next</button></div>}
          </div>
          <div className="full-stack-pane">
            <h3>Relationship explorer</h3>
            {!node?<p>Select an architecture node to inspect incoming and outgoing relationships.</p>:<>
              <h4 className="full-stack-selected" data-layer={node.type}>{node.label}</h4><p>{node.evidence.path}:{node.evidence.lineStart} · {node.evidence.status}</p>
              {neighbors.length===0&&<p>No indexed relationships for this node.</p>}
              <ul className="full-stack-node-list">{neighbors.slice(0,100).map(edge=>{
                const incoming=edge.to===selected
                const other=nodeMap.get(incoming?edge.from:edge.to)
                return <li key={edge.id}><button type="button" data-layer={other?.type} onClick={()=>other&&setSelected(other.id)}><strong>{incoming?'←':'→'} {other?.label??'Unknown'}</strong><small>{edge.type} · {edge.status}</small><small>{edge.evidence.path}:{edge.evidence.lineStart}</small><small>{edge.detail}</small></button></li>
              })}</ul>
              {neighbors.length>100&&<p>Showing the first 100 of {neighbors.length} relationships.</p>}
            </>}
          </div>
        </div>
        <details className="full-stack-pane"><summary>Unresolved relationships ({result.unresolved.length})</summary><ul>{result.unresolved.slice(0,100).map((item,i)=><li key={i}><strong>{item.target}</strong> — {item.reason} ({item.path}:{item.line})</li>)}</ul>{result.unresolved.length>100&&<p>Showing the first 100 unresolved relationships.</p>}</details>
        <details className="full-stack-pane"><summary>Analysis limitations</summary><ul>{result.limitations.map(item=><li key={item}>{item}</li>)}</ul></details>
      </>}
      <details className="full-stack-pane"><summary>Optional backend metadata</summary><p>Disabled by default. Run the local backend metadata CLI only for a project you are authorized to inspect, with a narrowly scoped token and explicit consent. It returns Supabase OpenAPI metadata or Firebase project metadata, not database rows. No token is requested by this browser or MCP interface.</p><code>node mcp-server/backend-metadata-cli.mjs &lt;supabase|firebase&gt; &lt;project-ref&gt; --consent</code><p>See the M27 documentation for configuration and limitations.</p></details>
    </section>
  )
}
