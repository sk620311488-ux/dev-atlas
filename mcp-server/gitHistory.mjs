import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'
import { realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { HISTORY_LIMITS, isCommitId, isExcludedHistoryPath, redactHistorySubject, validateGitHistory } from '../src/lib/intelligence/gitHistoryContract.mjs'

const exec=promisify(execFile)
const MAX_SCAN_MS=45_000
const COMMAND_BYTES=2*1024*1024
const SAFE_COMMANDS=new Set(['rev-parse','symbolic-ref','for-each-ref','log','diff-tree','rev-list','ls-tree','cat-file'])
function environment(){
  const env=Object.fromEntries(Object.entries(process.env).filter(([name])=>!/^GIT_/i.test(name)))
  return {...env,GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'',GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null',GIT_NO_REPLACE_OBJECTS:'1',GIT_PAGER:'cat',LC_ALL:'C'}
}
export async function runReadOnlyGit(root,args,deadline){
  if(!SAFE_COMMANDS.has(args[0]))throw new Error('Unsupported read-only Git command.')
  const remaining=deadline-Date.now()
  if(remaining<=0)throw new Error('Git history scan timed out.')
  try {
    const {stdout}=await exec('git',['--no-pager','-C',root,...args],{shell:false,encoding:'utf8',timeout:Math.min(remaining,8000),maxBuffer:COMMAND_BYTES,windowsHide:true,env:environment()})
    return stdout
  }catch {throw new Error('Local Git metadata could not be read (missing Git, invalid checkout, timeout or output limit).')}
}
export async function identifyHistoryRepository(repositoryPath,deadline=Date.now()+MAX_SCAN_MS){
  if(typeof repositoryPath!=='string'||!path.isAbsolute(repositoryPath))throw new Error('Select an absolute local checkout path.')
  const requested=await realpath(repositoryPath)
  if(!(await stat(requested)).isDirectory()||requested===path.parse(requested).root)throw new Error('Select a Git checkout directory, not a filesystem root.')
  const root=await realpath((await runReadOnlyGit(requested,['rev-parse','--show-toplevel'],deadline)).trim())
  if(root!==requested)throw new Error('Select the Git checkout root rather than a nested directory.')
  const gitDir=await realpath((await runReadOnlyGit(root,['rev-parse','--absolute-git-dir'],deadline)).trim())
  const commonGitDir=await realpath((await runReadOnlyGit(root,['rev-parse','--path-format=absolute','--git-common-dir'],deadline)).trim())
  const id=createHash('sha256').update(root).update('\0').update(gitDir).digest('hex')
  return {root,gitDir,commonGitDir,repository:{id,name:path.basename(root).slice(0,240)}}
}
function boundedInteger(value,min,max,label){
  if(!Number.isInteger(value)||value<min||value>max)throw new RangeError(label+' must be between '+min+' and '+max+'.')
  return value
}
async function readObservation(root,deadline){
  const shallow=(await runReadOnlyGit(root,['rev-parse','--is-shallow-repository'],deadline)).trim()==='true'
  let branch=null,head=null
  try {branch=(await runReadOnlyGit(root,['symbolic-ref','--quiet','--short','HEAD'],deadline)).trim().slice(0,512)}catch {/* detached HEAD */}
  try {head=(await runReadOnlyGit(root,['rev-parse','--verify','HEAD^{commit}'],deadline)).trim()}catch {/* unborn HEAD verified below */}
  if(head!==null&&!isCommitId(head))throw new Error('Invalid Git HEAD.')
  const raw=await runReadOnlyGit(root,['for-each-ref','--count='+String(HISTORY_LIMITS.refs+1),'--format=%(refname)%00%(objectname)','refs/heads','refs/remotes'],deadline)
  const all=raw.trimEnd().split('\n').filter(Boolean).map(line=>{const [name,id]=line.split('\0');return {name,id}})
  if(all.some(ref=>!isCommitId(ref.id)||ref.name.length>512))throw new Error('Invalid or oversized Git reference encountered.')
  if(!head&&(branch===null||all.some(ref=>ref.name==='refs/heads/'+branch)))throw new Error('Unable to verify the checkout HEAD.')
  return {head,branch,shallow,refs:all.slice(0,HISTORY_LIMITS.refs),refsTruncated:all.length>HISTORY_LIMITS.refs}
}
export function parseChangedPaths(raw){
  const fields=raw.split('\0')
  if(fields.at(-1)==='')fields.pop()
  const changes=[]
  let incomplete=false
  for(let i=0;i<fields.length;){
    const code=fields[i++]
    if(!/^(?:[AMDTUXB]|[RC]\d{1,3}|M\d{1,3})$/.test(code)){incomplete=true;break}
    const status=code[0],first=fields[i++]
    const rename=status==='R'||status==='C'
    const second=rename?fields[i++]:null
    if(!first||(rename&&!second)){incomplete=true;break}
    if(isExcludedHistoryPath(first)||(rename&&isExcludedHistoryPath(second))){incomplete=true;continue}
    if(changes.length>=HISTORY_LIMITS.changesPerCommit){incomplete=true;break}
    changes.push({status,path:rename?second:first,...(rename?{previousPath:first,similarity:Number(code.slice(1))}: {})})
  }
  return {changes,changesIncomplete:incomplete}
}
function parseLog(raw,observedAt){
  const fields=raw.split('\0')
  if(fields.at(-1)==='')fields.pop()
  if(fields.length%5!==0)throw new Error('Unexpected Git log format.')
  const commits=[]
  for(let i=0;i<fields.length;i+=5){
    const [id,parents,authoredAt,committedAt,subject]=fields.slice(i,i+5)
    const list=parents?parents.split(' '):[]
    if(!isCommitId(id)||list.length>64||!list.every(isCommitId)||!Number.isFinite(Date.parse(authoredAt))||!Number.isFinite(Date.parse(committedAt)))throw new Error('Unexpected Git commit metadata.')
    commits.push({id,parents:list,authoredAt,committedAt,lastObservedAt:observedAt,subject:redactHistorySubject(subject),changes:[],changesIncomplete:false})
  }
  return commits
}
export async function captureGitHistory(repositoryPath,{explicitConsent=false,limit=100}={}){
  if(explicitConsent!==true)throw new Error('Local Git history is disabled until explicitly enabled.')
  boundedInteger(limit,1,HISTORY_LIMITS.commits,'Commit limit')
  const deadline=Date.now()+MAX_SCAN_MS
  const {root,repository}=await identifyHistoryRepository(repositoryPath,deadline)
  const observedAt=new Date().toISOString()
  const before=await readObservation(root,deadline)
  const commits=before.head?parseLog(await runReadOnlyGit(root,['log','--no-show-signature','-z','--date-order','--max-count='+String(limit+1),'--format=%H%x00%P%x00%aI%x00%cI%x00%s',before.head,'--'],deadline),observedAt):[]
  const captureTruncated=commits.length>limit
  commits.splice(limit)
  for(const commit of commits){
    // A shallow boundary has no traversable parent; don't misreport the whole tree as newly added.
    if(before.shallow&&!commit.parents.length){commit.changesIncomplete=true;continue}
    if(Date.now()>=deadline){commit.changesIncomplete=true;continue}
    try {
      const args=['diff-tree','--no-ext-diff','--no-textconv','--no-commit-id','--name-status','-z','-r','-M','-l200']
      if(commit.parents.length)args.push(commit.parents[0],commit.id,'--')
      else args.push('--root',commit.id,'--')
      Object.assign(commit,parseChangedPaths(await runReadOnlyGit(root,args,deadline)))
    }catch {commit.changesIncomplete=true}
  }
  // Ref races would make the observation inconsistent; fail without persisting.
  const after=await readObservation(root,deadline)
  if(JSON.stringify(before)!==JSON.stringify(after))throw new Error('Git references changed during capture. Retry after the checkout is stable.')
  return validateGitHistory({schemaVersion:1,kind:'local-git-history',repository,updatedAt:observedAt,commits,observations:[{...before,observedAt,captureTruncated:captureTruncated||commits.some(commit=>commit.changesIncomplete)}]})
}
