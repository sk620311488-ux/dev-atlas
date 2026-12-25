import {useEffect,useState} from 'react'
import {desktopRelease,terminalVersion} from '../../lib/distribution.mjs'
import {getDesktopConnections} from '../../lib/desktopConnections'

export const primaryTools = [
  {id:'Overview',label:'Overview',icon:'⌂'},
  {id:'Projects',label:'Projects',icon:'▦'},
  {id:'Code Atlas',label:'Code Atlas',icon:'⌘'},
  {id:'Full-stack Atlas',label:'Full-stack Atlas',icon:'⇄'},
  {id:'Connections',label:'Connections',icon:'◇'},
] as const

const toolGroups = [
  {label:'Architecture',tools:[{id:'Atlas Graph',label:'Project graph',icon:'◇'}]},
  {label:'Git & connections',tools:[
    {id:'Git History',label:'Git history',icon:'◷'},
    {id:'Pre-push Risk',label:'Pre-push risk',icon:'↗'},
  ]},
  {label:'Workspace',tools:[
    {id:'Knowledge Library',label:'Knowledge library',icon:'▤'},
    {id:'Technology Tracker',label:'Technologies',icon:'⌘'},
    {id:'Timeline',label:'Timeline',icon:'◷'},
    {id:'Storage Health',label:'Storage & backup',icon:'♡'},
  ]},
] as const
type NavItem={id:string;label:string;icon:string}

export function WorkspaceNavigation({active,onSelect,projectCount,onHome}:{active:string;onSelect:(id:string)=>void;projectCount:number;onHome?:()=>void}){
 const [menu,setMenu]=useState(false)
 const [more,setMore]=useState(!primaryTools.some(t=>t.id===active))
 const advanced=!primaryTools.some(t=>t.id===active)
 useEffect(()=>{if(advanced)setMore(true)},[advanced,active])
 useEffect(()=>{
  const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenu(false)}
  window.addEventListener('keydown',close)
  return()=>window.removeEventListener('keydown',close)
 },[])
 function select(id:string){onSelect(id);setMenu(false);if(primaryTools.some(t=>t.id===id))setMore(false)}
 function item(tool:NavItem){
  return <button type="button" key={tool.id} data-nav={tool.id} className={active===tool.id?'nav-item active':'nav-item'} aria-current={active===tool.id?'page':undefined} onClick={()=>select(tool.id)}><span className="nav-icon" aria-hidden="true">{tool.icon}</span><span className="nav-label">{tool.label}</span>{tool.id==='Projects'&&<span className="nav-count">{projectCount}</span>}</button>
 }
 return <aside className={'sidebar workspace-sidebar'+(menu?' mobile-nav-open':'')}>
  <div className="workspace-brand-row">
   <button type="button" className="brand workspace-brand" onClick={()=>select('Overview')} aria-label="DevAtlas overview"><span className="brand-mark">D</span><span className="brand-copy"><strong>devatlas</strong><small>DEVELOPER WORKSPACE</small></span></button>
   <button type="button" className="mobile-menu-toggle" aria-label={menu?'Close navigation':'Open navigation'} aria-expanded={menu} aria-controls="primary-navigation" onClick={()=>setMenu(v=>!v)}><span aria-hidden="true">{menu?'×':'☰'}</span>{menu?'Close':'Menu'}</button>
  </div>
  <nav id="primary-navigation" className="nav-list workspace-nav" aria-label="Main navigation">
   <div className="nav-primary">{primaryTools.map(item)}</div>
   <button type="button" className={'nav-item nav-more'+(advanced?' nav-more-active':'')} aria-expanded={more} aria-controls="advanced-tools" onClick={()=>setMore(v=>!v)}><span className="nav-icon" aria-hidden="true">⋯</span><span className="nav-label">More tools</span><span className="nav-chevron" aria-hidden="true">{more?'⌃':'⌄'}</span></button>
   <div id="advanced-tools" hidden={!more} className="nav-groups">
    {toolGroups.map(group=><div className="nav-group" key={group.label}><div className="nav-group-label">{group.label}</div>{group.tools.map(item)}</div>)}
   </div>
   {onHome&&<button type="button" className="nav-item nav-product" onClick={onHome}><span className="nav-icon" aria-hidden="true">←</span>Product &amp; downloads</button>}
  </nav>
  <div className="sidebar-bottom"><div className="local-card"><span className="local-dot"/><div><strong>Local workspace</strong><small>Stored on this device</small></div></div><div className="sidebar-version">DEVATLAS <span>v{getDesktopConnections()?desktopRelease.version:terminalVersion}</span></div></div>
 </aside>
}
