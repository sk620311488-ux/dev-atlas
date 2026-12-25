import {McpSetup} from './McpSetup'
import {BackendAccess} from '../backend/BackendAccess'
import {getDesktopConnections} from '../../lib/desktopConnections'

const providers=[
 {id:'github',name:'GitHub',mark:'GH',description:'Discover accessible repositories, select one, and map its application layers.',method:'GitHub App authorization'},
 {id:'supabase',name:'Supabase',mark:'S',description:'Map API-exposed schema objects and their columns.',method:'Scoped account authorization'},
 {id:'firebase',name:'Firebase',mark:'F',description:'Inspect authorized project metadata and state.',method:'Google read-only authorization'},
] as const
export type ConnectionProvider=typeof providers[number]['id']
export function Connections({selected,onSelect}:{selected:ConnectionProvider|null;onSelect:(provider:ConnectionProvider|null)=>void}){
 const provider=providers.find(item=>item.id===selected)
 return <section className="connections-workspace" aria-label="Provider connections">
  {!provider?<><div className="connections-intro"><span className="connection-lock" aria-hidden="true">◈</span><div><h2>Connect only what you need</h2><p>Start with GitHub to discover repositories, then inspect frontend and backend layers. Connect a backend project separately or alongside a repository.</p></div></div>
   <div className="provider-grid">{providers.map(item=><article className="provider-card" data-provider={item.id} key={item.id}>
    <div className="provider-card-header"><span className="provider-mark" aria-hidden="true">{item.mark}</span><span className="provider-method">Read-only</span></div>
    <h3>{item.name}</h3><p>{item.description}</p><small>{item.id==='github'?(getDesktopConnections()?'Account or device authorization':'Account authorization'):item.method}</small>
    <button className="primary-button provider-authorize" onClick={()=>onSelect(item.id)}>Authorize {item.name}<span aria-hidden="true">→</span></button>
   </article>)}</div>
   <div className="connection-privacy"><strong>Local &amp; optional</strong><p>{getDesktopConnections()?"Windows can remember GitHub authorization and automatically save encrypted graph snapshots. Other providers remain session-only.":"Web authorization stays in memory while the connected graph tools are open. Disconnecting or leaving those tools clears the session."} Authorize only the repository or project you have permission to inspect.</p></div><McpSetup/></>:
   <><div className="provider-heading"><button className="secondary-button" onClick={()=>onSelect(null)}>← All connections</button><span className="provider-context" data-provider={provider.id}><span className="provider-mark" aria-hidden="true">{provider.mark}</span>{provider.name}</span></div>
    {provider.id==='github'?null:<BackendAccess key={provider.id} fixedProvider={provider.id}/>}
   </>}
 </section>
}
