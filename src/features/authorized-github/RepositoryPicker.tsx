import {useState} from 'react'
type Repository={name:string;branch:string;private:boolean}
export function RepositoryPicker({repositories,value,onChange,disabled=false}:{repositories:Repository[];value:string;onChange:(repository:Repository|null)=>void;disabled?:boolean}){
 const [query,setQuery]=useState('')
 const visible=repositories.filter(r=>r.name===value||r.name.toLowerCase().includes(query.trim().toLowerCase()))
 return <div className="repository-picker">
  <label className="full-stack-search">Find a repository<input value={query} disabled={disabled} onChange={e=>setQuery(e.target.value)} placeholder="Search by owner or name" /></label>
  <label className="full-stack-search">Repository<select aria-label="Repository" value={value} disabled={disabled} onChange={e=>onChange(repositories.find(r=>r.name===e.target.value)??null)}><option value="">Select a repository</option>{visible.map(r=><option key={r.name} value={r.name}>{r.name} · {r.private?'Private':'Public'}</option>)}</select></label>
  <small>{visible.length} of {repositories.length} accessible repositories shown</small>
 </div>
}
