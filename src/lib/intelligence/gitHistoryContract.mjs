export const HISTORY_LIMITS = Object.freeze({commits:250, changesPerCommit:500, refs:1000, observations:60, bytes:8*1024*1024, retentionDays:90})
const shaPattern=/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/
export const isCommitId=value=>typeof value==='string'&&shaPattern.test(value)
const date=value=>typeof value==='string'&&value.length<=40&&Number.isFinite(Date.parse(value))
const text=(value,max)=>typeof value==='string'&&value.length<=max
const statuses=new Set(['A','M','D','R','C','T','U','X','B'])
export function isHistoryPath(value){
  return text(value,1024)&&value.length>0&&!value.startsWith('/')&&!/^[A-Za-z]:/.test(value)&&!value.includes('\\')&&!/[\x00-\x1f\x7f]/.test(value)&&!value.split('/').some(p=>!p||p==='.'||p==='..')
}
export function isExcludedHistoryPath(path){
  return !isHistoryPath(path)||/(?:^|\/)(?:\.env(?:\.[^/]*)?|\.git|\.ssh|\.aws|node_modules|vendor|dist|build|credentials(?:\.[^/]*)?|secrets?(?:\.[^/]*)?)(?:\/|$)/i.test(path)||/\.(?:pem|p12|pfx|key|keystore)$/i.test(path)
}
export function redactHistorySubject(value){
  // Subjects are metadata, not patch text; this is defense in depth only.
  return value.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\b(?:gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{12,}|sk-[A-Za-z0-9_-]{12,}|sb_secret_[A-Za-z0-9_-]{8,}|AKIA[A-Z0-9]{16})\b/g,'[redacted]').replace(/\b(?:token|api[_ -]?key|password|secret)\s*[:=]\s*\S+/gi,'[redacted]').slice(0,240)
}
function invalid(){throw new Error('Invalid or unsupported DevAtlas Git history snapshot.')}
function changeRecord(value){
  if(!value||!statuses.has(value.status)||isExcludedHistoryPath(value.path))invalid()
  if((value.status==='R'||value.status==='C')&&isExcludedHistoryPath(value.previousPath))invalid()
  return {status:value.status,path:value.path,...(value.status==='R'||value.status==='C'?{previousPath:value.previousPath}:{}),
    ...(Number.isInteger(value.similarity)&&value.similarity>=0&&value.similarity<=100?{similarity:value.similarity}:{})}
}
function commitRecord(value){
  if(!value||!isCommitId(value.id)||!Array.isArray(value.parents)||value.parents.length>64||!value.parents.every(isCommitId)||!date(value.authoredAt)||!date(value.committedAt)||!date(value.lastObservedAt)||!text(value.subject,240)||!Array.isArray(value.changes)||value.changes.length>HISTORY_LIMITS.changesPerCommit||typeof value.changesIncomplete!=='boolean')invalid()
  return {id:value.id,parents:[...value.parents],authoredAt:value.authoredAt,committedAt:value.committedAt,lastObservedAt:value.lastObservedAt,subject:redactHistorySubject(value.subject),changes:value.changes.map(changeRecord),changesIncomplete:value.changesIncomplete}
}
function observationRecord(value){
  if(!value||!date(value.observedAt)||!(value.head===null||isCommitId(value.head))||!(value.branch===null||text(value.branch,512))||typeof value.shallow!=='boolean'||typeof value.refsTruncated!=='boolean'||typeof value.captureTruncated!=='boolean'||!Array.isArray(value.refs)||value.refs.length>HISTORY_LIMITS.refs)invalid()
  const names=new Set()
  const refs=value.refs.map(ref=>{
    if(!ref||!text(ref.name,512)||!/^refs\/(?:heads|remotes)\/.+/.test(ref.name)||/[\x00-\x20\x7f]/.test(ref.name)||!isCommitId(ref.id)||names.has(ref.name))invalid()
    names.add(ref.name);return {name:ref.name,id:ref.id}
  })
  return {observedAt:value.observedAt,head:value.head,branch:value.branch,shallow:value.shallow,refsTruncated:value.refsTruncated,captureTruncated:value.captureTruncated,refs}
}
export function validateGitHistory(value){
  if(!value||value.schemaVersion!==1||value.kind!=='local-git-history'||!value.repository||!text(value.repository.id,64)||!/^[a-f0-9]{64}$/.test(value.repository.id)||!text(value.repository.name,240)||!date(value.updatedAt)||!Array.isArray(value.commits)||value.commits.length>HISTORY_LIMITS.commits||!Array.isArray(value.observations)||value.observations.length>HISTORY_LIMITS.observations)invalid()
  const commits=value.commits.map(commitRecord)
  if(new Set(commits.map(commit=>commit.id)).size!==commits.length)invalid()
  return {schemaVersion:1,kind:'local-git-history',repository:{id:value.repository.id,name:value.repository.name},updatedAt:value.updatedAt,commits,observations:value.observations.map(observationRecord)}
}
export function parseGitHistorySnapshot(raw){
  if(typeof raw!=='string'||new TextEncoder().encode(raw).length>HISTORY_LIMITS.bytes)throw new Error('History snapshot exceeds the 8 MiB limit.')
  let value
  try {value=JSON.parse(raw)}catch {invalid()}
  return validateGitHistory(value)
}
export function compareObservedRefs(before,after){
  if(!before||!after)return []
  const old=new Map(before.refs.map(ref=>[ref.name,ref.id]))
  const current=new Map(after.refs.map(ref=>[ref.name,ref.id]))
  const changes=[]
  for(const [name,id] of current){
    const previous=old.get(name)
    if(previous&&previous!==id)changes.push({name,previous,id,kind:'moved'})
    else if(!previous&&!before.refsTruncated)changes.push({name,previous:null,id,kind:'appeared'})
  }
  if(!after.refsTruncated)for(const [name,id] of old)if(!current.has(name))changes.push({name,previous:id,id:null,kind:'disappeared'})
  return changes
}
