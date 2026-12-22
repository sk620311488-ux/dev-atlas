import { captureGitHistory } from './gitHistory.mjs'
import { loadGitHistory } from './gitHistoryStore.mjs'
import { isCommitId, compareObservedRefs } from '../src/lib/intelligence/gitHistoryContract.mjs'

// MCP receives no filesystem or Git revision argument. Only the owner-configured checkout/store is used.
export function createGitHistoryQueries({repositoryPath,service,enabled=false,storeDirectory}){
  let latest=null
  function check(){if(enabled!==true)throw new Error('Git history is opt-in. Start the local MCP process with DEVATLAS_GIT_HISTORY=1 only if you want to expose history.')}
  async function getSnapshot(source,limit){
    check()
    if(source==='stored'){
      if(!storeDirectory)throw new Error('Configure DEVATLAS_GIT_HISTORY_STORE as an existing local history-store directory.')
      const snapshot=await loadGitHistory(repositoryPath,storeDirectory,{explicitConsent:true})
      if(!snapshot)throw new Error('No saved Git history; run a local capture first.')
      return snapshot
    }
    if(source!=='live')throw new Error('Unknown Git history source.')
    return captureGitHistory(repositoryPath,{explicitConsent:true,limit})
  }
  async function timeline({source='live',limit=10}={}){
    check()
    if(!Number.isInteger(limit)||limit<1||limit>25)throw new RangeError('MCP history limit must be between 1 and 25.')
    latest=await getSnapshot(source,limit)
    const commits=latest.commits.slice(0,limit).map(commit=>({...commit,changes:commit.changes.slice(0,30),changesIncomplete:commit.changesIncomplete||commit.changes.length>30}))
    const observation=latest.observations.at(-1)
    const previous=latest.observations.at(-2)
    const differences=compareObservedRefs(previous,observation)
    return {repository:latest.repository,updatedAt:latest.updatedAt,source,commits,latestObservation:observation?{...observation,refs:observation.refs.slice(0,100),refsTruncated:observation.refsTruncated||observation.refs.length>100}:null,observedRefChanges:differences.slice(0,100),observedRefChangesTruncated:differences.length>100,commitCount:latest.commits.length,resultTruncated:latest.commits.length>limit||commits.some(c=>c.changesIncomplete)||Boolean(observation?.captureTruncated||observation?.refsTruncated||observation?.refs.length>100||differences.length>100),notice:'Local Git observations and commit metadata, not a verified push log. No patch bodies.'}
  }
  function context({commitId}){
    check()
    if(!isCommitId(commitId))throw new Error('Provide a complete commit ID from get_git_change_timeline.')
    if(!latest)throw new Error('Call get_git_change_timeline first.')
    const commit=latest.commits.find(item=>item.id===commitId)
    if(!commit)throw new Error('Commit is not in the latest queried history snapshot.')
    const changed=new Set(commit.changes.flatMap(item=>[item.path,...(item.previousPath?[item.previousPath]:[])]))
    const graph=service.getFullStackArchitecture({limit:2000})
    const nodes=graph.nodes.filter(node=>changed.has(node.evidence.path))
    return {commit:{...commit,changes:commit.changes.slice(0,100),changesIncomplete:commit.changesIncomplete||commit.changes.length>100},architectureNodes:nodes.slice(0,100),architectureResultTruncated:graph.resultTruncated||graph.summary.truncated||nodes.length>100,notice:'Path matches against the current indexed architecture only; not historical graph reconstruction or verified impact.'}
  }
  return {timeline,context}
}
