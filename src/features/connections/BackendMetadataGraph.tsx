import {useState} from 'react'
import type {BackendMetadata} from '../../lib/desktopConnections'

export function BackendMetadataGraph({result}:{result:BackendMetadata}){
 const [filter,setFilter]=useState('')
 const [selected,setSelected]=useState('')
 const provider=result.provider==='supabase'?'Supabase':'Firebase'
 if('objects' in result.metadata){
  const objects=result.metadata.objects
  const visible=objects.filter(item=>item.name.toLowerCase().includes(filter.trim().toLowerCase()))
  const object=visible.find(item=>item.name===selected)??visible[0]
  return <section className="full-stack-pane provider-graph" aria-label="Supabase metadata graph">
    <div className="provider-graph-heading"><div><h3>Schema metadata graph</h3><p>{objects.length} API-exposed objects{result.metadata.truncated?' · bounded response':''}. Membership and columns only; no inferred foreign keys.</p></div><span className="provider-verified">Verified response</span></div>
    <label className="full-stack-search">Find an exposed object<input value={filter} onChange={e=>{setFilter(e.target.value);setSelected('')}} placeholder="Table or object name"/></label>
    <div className="provider-graph-scroll">
     <div className="provider-graph-node" data-kind="project"><small>{provider} project</small><strong>{result.projectRef}</strong></div>
     <div className="provider-graph-connector"><span>exposes</span><b aria-hidden="true">→</b></div>
     <div className="provider-graph-collection"><small>API objects</small>{visible.slice(0,100).map(item=><button type="button" data-kind="object" key={item.name} className="provider-graph-node" aria-pressed={object?.name===item.name} onClick={()=>setSelected(item.name)}><strong>{item.name}</strong><small>{item.columns.length} columns</small></button>)}{visible.length===0&&<p>No matching objects.</p>}{visible.length>100&&<small>First 100 matches; refine the search.</small>}</div>
     {object&&<><div className="provider-graph-connector"><span>contains</span><b aria-hidden="true">→</b></div><div className="provider-graph-collection"><small>Columns of {object.name}</small>{object.columns.map(column=><div className="provider-graph-node" data-kind="column" key={column}><strong>{column}</strong></div>)}{!object.columns.length&&<p>No columns exposed.</p>}</div></>}
    </div>
  </section>
 }
 return <section className="full-stack-pane provider-graph" aria-label="Firebase metadata graph">
  <div className="provider-graph-heading"><div><h3>Project metadata graph</h3><p>Only observed project metadata is shown. Firestore collections, documents and relationships are not requested.</p></div><span className="provider-verified">Verified response</span></div>
  <div className="provider-graph-scroll"><div className="provider-graph-node" data-kind="project"><small>Firebase project</small><strong>{result.metadata.projectId}</strong></div><div className="provider-graph-connector"><span>reports</span><b aria-hidden="true">→</b></div><div className="provider-graph-node" data-kind="object"><small>Project state</small><strong>{result.metadata.state}</strong></div></div>
 </section>
}
