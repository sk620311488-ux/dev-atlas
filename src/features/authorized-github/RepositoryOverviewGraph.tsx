import {useEffect,useId,useMemo,useRef,useState} from 'react'
import {buildRepositoryOverview,layoutRepositoryOverview} from '../../lib/intelligence/repositoryOverview.mjs'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'
import type {RepositoryLayer} from '../../lib/intelligence/repositoryLayers.mjs'
type Mode='modules'|'files'|'module'|'focus'
const short=(value:string,max:number)=>value.length>max?value.slice(0,max-1)+'…':value
export function RepositoryOverviewGraph({graph,layers,selected,mode,onMode,onSelect}:{graph:AuthorizedGithubGraph;layers:Map<string,RepositoryLayer>;selected:string;mode:Mode;onMode:(mode:Mode)=>void;onSelect:(file:string)=>void}){
 const [module,setModule]=useState(''),[zoom,setZoom]=useState<number|null>(null),[viewport,setViewport]=useState(720)
 const viewportRef=useRef<HTMLDivElement>(null)
 const marker=useId()
 useEffect(()=>{const el=viewportRef.current;if(!el)return;const update=()=>setViewport(el.clientWidth||720);update();const observer=new ResizeObserver(update);observer.observe(el);return()=>observer.disconnect()},[mode])
 const overview=useMemo(()=>buildRepositoryOverview(graph,layers,mode==='focus'?'files':mode,module),[graph,layers,mode,module])
 const layout=useMemo(()=>layoutRepositoryOverview(overview.nodes,viewport<480?2:viewport<800?3:4),[overview,viewport])
 const position=useMemo(()=>new Map(layout.items.map(n=>[n.id,n])),[layout])
 const scale=zoom??Math.min(1,viewport/layout.width)
 const relations=graph.dependencies.filter(e=>e.from===selected||e.to===selected)
 function change(next:Mode){setZoom(null);onMode(next)}
 function openNode(id:string,kind:'module'|'file'){if(kind==='module'){setModule(id);change('module')}else{onSelect(id);change('focus')}}
 function edgePath(from:{x:number;y:number},to:{x:number;y:number}){
  const w=layout.nodeWidth,h=layout.nodeHeight
  if(from.x===to.x){const startX=from.x+w,startY=from.y+h/2,endY=to.y+h/2;return `M ${startX} ${startY} C ${startX+25} ${startY}, ${startX+25} ${endY}, ${startX} ${endY}`}
  const forward=to.x>from.x,startX=from.x+(forward?w:0),endX=to.x+(forward?0:w),startY=from.y+h/2,endY=to.y+h/2,bend=Math.max(18,Math.abs(endX-startX)*.43)*(forward?1:-1)
  return `M ${startX} ${startY} C ${startX+bend} ${startY}, ${endX-bend} ${endY}, ${endX} ${endY}`
 }
 return <section className="full-stack-pane repository-overview" aria-label="Authorized repository graph">
  <div className="provider-graph-heading"><div><h3>Repository graph</h3><p>Explore the imported repository as a whole, then select a module or file to inspect verified imports.</p></div><span className="provider-verified">{graph.partial?'Partial snapshot':'Repository snapshot'}</span></div>
  <div className="repo-overview-controls"><div className="repo-overview-tabs" role="group" aria-label="Repository graph view"><button type="button" aria-pressed={mode==='modules'} onClick={()=>change('modules')}>Modules</button><button type="button" aria-pressed={mode==='files'} onClick={()=>change('files')}>All files</button><button type="button" aria-pressed={mode==='focus'} disabled={!selected} onClick={()=>change('focus')}>File focus</button></div>{mode!=='focus'&&<div className="repo-overview-zoom" role="group" aria-label="Graph zoom"><button type="button" aria-label="Zoom out" onClick={()=>setZoom(Math.max(.25,scale-.2))} disabled={scale<=.25}>−</button><button type="button" onClick={()=>setZoom(null)}>Fit width</button><button type="button" aria-label="Zoom in" onClick={()=>setZoom(Math.min(2,scale+.2))} disabled={scale>=2}>+</button></div>}</div>
  {mode==='focus'?<div className="repo-focus"><p><strong>Selected file</strong></p><div className="provider-graph-node" data-kind="object"><strong>{selected}</strong><small>{relations.length} verified imports / dependents</small></div><div className="repo-focus-links">{relations.map((edge,i)=><button className="provider-graph-node" data-kind="column" key={i} onClick={()=>onSelect(edge.from===selected?edge.to:edge.from)}><strong>{edge.from===selected?'→ '+edge.to:'← '+edge.from}</strong><small>{edge.from}:{edge.line}</small></button>)}</div>{!relations.length&&<p>No resolved imports for this file.</p>}</div>:<>
   {mode==='module'&&<div className="repo-overview-module"><button className="secondary-button" onClick={()=>change('modules')}>← All modules</button><strong>{module} · connected files</strong></div>}
   <p className="repo-overview-stats" aria-live="polite">{overview.fileCount} of {graph.files.length} imported files · {overview.totalImports} verified import references{mode==='modules'?' · '+overview.nodes.length+' modules':''}</p>
   <div className="repo-overview-legend"><span data-repo-layer="frontend">Frontend</span><span data-repo-layer="backend">Backend</span><span data-repo-layer="both">Mixed</span><span data-repo-layer="unclassified">Other</span><span>→ Verified import</span></div>
   {overview.nodes.length===0?<p>No supported files in this snapshot.</p>:<div ref={viewportRef} className="repo-overview-canvas" tabIndex={0} aria-label="Scrollable repository graph">
    <svg role="group" aria-label={mode==='modules'?'Whole repository module graph':'Repository file graph'} style={{width:layout.width*scale,height:layout.height*scale}} viewBox={`0 0 ${layout.width} ${layout.height}`}>
     <defs><marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor"/></marker></defs>
     <g className="repo-overview-edges" aria-hidden="true">{overview.edges.map(edge=>{const from=position.get(edge.from),to=position.get(edge.to);return from&&to?<path data-import-count={edge.count} key={JSON.stringify([edge.from,edge.to])} d={edgePath(from,to)} markerEnd={`url(#${marker})`} strokeWidth={Math.min(3,1+Math.log2(edge.count)/2)}><title>{edge.from} → {edge.to}: {edge.count} verified import references</title></path>:null})}</g>
     {layout.items.map(node=><g key={node.id} role="button" tabIndex={0} data-repository-node={node.id} data-repo-layer={node.layer} aria-label={node.kind==='module'?node.id+', '+node.fileCount+' files':node.id} className="repo-overview-node" onClick={()=>openNode(node.id,node.kind)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openNode(node.id,node.kind)}}}><rect x={node.x} y={node.y} width={layout.nodeWidth} height={layout.nodeHeight} rx="10"/><rect className="repo-overview-accent" x={node.x} y={node.y+1} width="5" height={layout.nodeHeight-2} rx="2"/><text className="repo-overview-label" x={node.x+14} y={node.y+28}>{short(node.label,26)}</text><text className="repo-overview-detail" x={node.x+14} y={node.y+52}>{short(node.detail,33)}</text><title>{node.id} · {node.detail}</title></g>)}
    </svg>
   </div>}
   <p className="repo-overview-help">{mode==='modules'?'Module nodes include every imported file; arrows aggregate verified imports between modules. Select a module to drill down.':'Each node is one imported file. Select a file to inspect its direct relationships.'} {graph.partial?'Skipped or limited source is not represented.':''}</p>
  </>}
 </section>
}
