import {useMemo,useState} from 'react'
import {classifyRepositoryLayers} from '../../lib/intelligence/repositoryLayers.mjs'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'
import {BackendAccess} from '../backend/BackendAccess'
const names={frontend:'Frontend detected',backend:'Backend detected','full-stack':'Full-stack detected',undetermined:'Unclassified repository'} as const
export function RepositoryArchitecture({graph,onSelectFile,showBackend=true}:{graph:AuthorizedGithubGraph;onSelectFile:(path:string)=>void;showBackend?:boolean}){
 const layers=useMemo(()=>classifyRepositoryLayers(graph),[graph])
 const [provider,setProvider]=useState<'supabase'|'firebase'|null>(null)
 const nodes=useMemo(()=>new Map(graph.nodes.map(n=>[n.id,n])),[graph])
 const relations=graph.edges.filter(edge=>{const from=nodes.get(edge.from),to=nodes.get(edge.to);return from&&to&&from.type!==to.type})
 return <section className="repository-architecture full-stack-pane" aria-label="Repository application layers">
  <div className="provider-graph-heading"><div><h3>Application architecture</h3><p>Detected from available source. Unknown or skipped files can hide additional layers.</p></div><span className="provider-verified">{names[layers.kind]}</span></div>
  <div className="repository-layer-grid">
   {([['frontend','Frontend',layers.frontendCount],['backend','Backend',layers.backendCount],['unclassified','Unclassified',layers.unclassifiedCount]] as const).map(([layer,label,count])=><div className="repository-layer-card" data-repo-layer={layer} key={layer}><strong>{count}</strong><span>{label}</span><small>{layer==='unclassified'?'No clear layer evidence':'Files with layer evidence'}</small></div>)}
  </div>
  <p className="repository-layer-note">Files can have evidence for both layers. Detected paths are candidates, not proof of deployed architecture.</p>
  {relations.length>0?<><h4>Source-derived relationships</h4><div className="repository-relations">{relations.slice(0,16).map(edge=>{const from=nodes.get(edge.from)!,to=nodes.get(edge.to)!;return <div className="repository-relation" key={edge.id}><button className="repository-relation-node" data-repo-layer={layers.byPath.get(from.path)} onClick={()=>onSelectFile(from.path)}><small>{from.type}</small><strong>{from.label}</strong><small>{from.path}:{from.line}</small></button><div className="repository-relation-arrow"><span>{edge.status}</span><b aria-hidden="true">→</b><small>{edge.type}</small></div><button className="repository-relation-node" data-repo-layer={layers.byPath.get(to.path)} onClick={()=>onSelectFile(to.path)}><small>{to.type}</small><strong>{to.label}</strong><small>{to.path}:{to.line}</small></button></div>})}</div>{relations.length>16&&<p>Showing 16 of {relations.length} relationships. Select files to inspect more.</p>}</>:<p>No cross-layer relationships resolved by the supported analyzers. The file import graph remains available.</p>}
  {showBackend&&<div className="repository-backend"><h4>Backend metadata (optional)</h4><p>{layers.databaseSignals?'Database or edge-function signals were found. ':'If this repository connects to an external backend, '}Authorize the project you want to inspect alongside this code graph. No database rows or secret keys are fetched; project ownership and source-to-project bindings are not verified by DevAtlas.</p>
   <div className="full-stack-actions"><button className={provider==='supabase'?'primary-button':'secondary-button'} aria-pressed={provider==='supabase'} onClick={()=>setProvider(provider==='supabase'?null:'supabase')}>Authorize Supabase</button><button className={provider==='firebase'?'primary-button':'secondary-button'} aria-pressed={provider==='firebase'} onClick={()=>setProvider(provider==='firebase'?null:'firebase')}>Authorize Firebase</button></div>
   {provider&&<div className="repository-attached"><div className="provider-graph-heading"><strong>User-associated project · {graph.repository}</strong><button className="secondary-button" onClick={()=>setProvider(null)}>Remove association</button></div><BackendAccess key={provider} fixedProvider={provider}/></div>}
  </div>}
 </section>
}
