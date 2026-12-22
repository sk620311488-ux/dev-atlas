import {useEffect,useMemo,useRef,useState} from 'react'
import {HISTORY_LIMITS,parseGitHistorySnapshot,compareObservedRefs} from '../../lib/intelligence/gitHistoryContract.mjs'
import type {GitHistory} from '../../lib/intelligence/gitHistoryContract.mjs'

const statusNames:Record<string,string>={A:'Added',M:'Modified',D:'Deleted',R:'Renamed',C:'Copied',T:'Type changed',U:'Unmerged',X:'Unknown',B:'Broken pairing'}
const short=(value:string|null)=>value?.slice(0,12)??'—'
const formatDate=(value:string)=>new Date(value).toLocaleString()
export function GitHistoryAtlas(){
  const [history,setHistory]=useState<GitHistory|null>(null)
  const [notice,setNotice]=useState('')
  const [query,setQuery]=useState('')
  const [selected,setSelected]=useState('')
  const [page,setPage]=useState(0)
  const [changePage,setChangePage]=useState(0)
  const [observationIndex,setObservationIndex]=useState(0)
  const input=useRef<HTMLInputElement|null>(null)
  const generation=useRef(0)
  useEffect(()=>()=>{generation.current++},[])
  function clear(){generation.current++;setHistory(null);setNotice('');setQuery('');setSelected('');setPage(0);setChangePage(0);setObservationIndex(0)}
  async function importSnapshot(file:File|undefined){
    if(!file)return
    clear()
    const current=generation.current
    try{
      if(file.size>HISTORY_LIMITS.bytes)throw new Error('History snapshot exceeds the 8 MiB limit.')
      const snapshot=parseGitHistorySnapshot(await file.text())
      if(current!==generation.current)return
      setHistory(snapshot);setSelected(snapshot.commits[0]?.id??'');setObservationIndex(Math.max(0,snapshot.observations.length-1))
      setNotice('History loaded locally. No upload or browser persistence.')
    }catch(error){if(current===generation.current)setNotice(error instanceof Error?error.message:'Unable to load the snapshot.')}
  }
  const visible=useMemo(()=>{
    const term=query.trim().toLowerCase()
    return (history?.commits??[]).filter(commit=>!term||commit.id.includes(term)||commit.subject.toLowerCase().includes(term)||commit.changes.some(change=>[change.path,change.previousPath??''].some(path=>path.toLowerCase().includes(term))))
  },[history,query])
  const commit=history?.commits.find(item=>item.id===selected)
  const observation=history?.observations[observationIndex]
  const refChanges=useMemo(()=>compareObservedRefs(history?.observations[observationIndex-1],observation),[history,observationIndex,observation])
  return <section className="full-stack-atlas" aria-label="Local Git history">
    <div className="full-stack-toolbar">
      <div><h2>Git history</h2><p>Inspect locally captured commits and reference changes. No accounts or upload.</p></div>
      <div className="full-stack-actions">
        <input ref={input} hidden type="file" accept=".json,application/json" onChange={event=>{void importSnapshot(event.target.files?.[0]);event.target.value=''}}/>
        <button type="button" className="primary-button" onClick={()=>input.current?.click()}>Open history snapshot</button>
        {history&&<button type="button" className="secondary-button" onClick={clear}>Clear history view</button>}
      </div>
    </div>
    {notice&&<p className="full-stack-status" role="status">{notice}</p>}
    {!history?<div className="full-stack-pane"><h3>Capture history on your computer</h3><p>From the DevAtlas checkout, run the optional CLI using your Git project root and an existing private directory outside the project.</p><code>node mcp-server/git-history-cli.mjs capture "ABSOLUTE_CHECKOUT" "ABSOLUTE_HISTORY_STORE" --consent</code><p>Open the generated <code>devatlas-history-*.json</code> file using the button above. The browser cannot run Git itself. Snapshots contain commit metadata, not patch bodies.</p></div>:<>
      <div className="full-stack-pane"><h3>{history.repository.name}</h3><p>{history.commits.length} retained commits · {history.observations.length} observations · Updated {formatDate(history.updatedAt)}</p><p><strong>Local observations only.</strong> Ref changes do not prove when a remote push occurred.</p></div>
      <div className="full-stack-columns">
        <div className="full-stack-pane">
          <h3>Commit timeline</h3>
          <label className="full-stack-search">Filter commits<input value={query} onChange={event=>{setQuery(event.target.value);setPage(0)}} placeholder="Commit, subject or changed file"/></label>
          <ul className="full-stack-node-list">{visible.slice(page*40,page*40+40).map(item=><li key={item.id}><button aria-pressed={selected===item.id} type="button" onClick={()=>{setSelected(item.id);setChangePage(0)}}><strong>{item.subject||'(No subject)'}</strong><small>{short(item.id)} · {formatDate(item.committedAt)}</small><small>{item.changes.length} recorded files{item.changesIncomplete?' · Partial':''}</small></button></li>)}</ul>
          {!visible.length&&<p>No matching commits.</p>}
          {visible.length>40&&<div className="full-stack-actions"><button className="secondary-button" disabled={page===0} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page+1}</span><button className="secondary-button" disabled={(page+1)*40>=visible.length} onClick={()=>setPage(page+1)}>Next</button></div>}
        </div>
        <div className="full-stack-pane"><h3>Commit details</h3>
          {commit?<><h4>{commit.subject||'(No subject)'}</h4><p><code>{commit.id}</code></p><p>Authored {formatDate(commit.authoredAt)} · Committed {formatDate(commit.committedAt)}</p><p>Parents: {commit.parents.map(short).join(', ')||'None recorded'}</p>{commit.parents.length>1&&<p>Merge changes are compared against the first parent.</p>}{commit.changesIncomplete&&<p role="status">Changed-file list is partial or unavailable; excluded files and limits may apply.</p>}
            <ul className="git-history-changes">{commit.changes.slice(changePage*50,changePage*50+50).map((change,index)=><li key={index}><span className="git-history-status">{statusNames[change.status]??change.status}</span><span>{change.previousPath?change.previousPath+' → ':''}{change.path}</span></li>)}</ul>
            {commit.changes.length>50&&<div className="full-stack-actions"><button className="secondary-button" disabled={changePage===0} onClick={()=>setChangePage(changePage-1)}>Previous files</button><span>Page {changePage+1}</span><button className="secondary-button" disabled={(changePage+1)*50>=commit.changes.length} onClick={()=>setChangePage(changePage+1)}>Next files</button></div>}
            {!commit.changes.length&&<p>No recorded changed paths.</p>}
          </>:<p>Select a commit.</p>}
        </div>
      </div>
      {observation&&<div className="full-stack-pane"><h3>Reference observations</h3><label className="full-stack-search">Captured at<select value={observationIndex} onChange={event=>setObservationIndex(Number(event.target.value))}>{history.observations.map((item,index)=><option key={index} value={index}>{formatDate(item.observedAt)} · {item.branch??'Detached HEAD'}</option>)}</select></label><p>HEAD: {short(observation.head)} · {observation.branch??'Detached HEAD'} {observation.shallow?'· Shallow checkout':''}{observation.captureTruncated||observation.refsTruncated?' · Partial capture':''}</p>
        <ul className="git-history-changes">{refChanges.slice(0,100).map(change=><li key={change.name}><span className="git-history-status">{change.kind}</span><span>{change.name}: {short(change.previous)} → {short(change.id)}</span></li>)}</ul>
        {!refChanges.length&&<p>{observationIndex?'No detected ref changes.':'First retained observation; comparison unavailable.'}</p>}{refChanges.length>100&&<p>Showing the first 100 of {refChanges.length} observed changes.</p>}<details><summary>Observed references ({observation.refs.length})</summary><ul className="git-history-changes">{observation.refs.slice(0,100).map(ref=><li key={ref.name}><span>{short(ref.id)}</span><span>{ref.name}</span></li>)}</ul>{observation.refs.length>100&&<p>Showing the first 100 references.</p>}</details>
      </div>}
    </>}
  </section>
}
