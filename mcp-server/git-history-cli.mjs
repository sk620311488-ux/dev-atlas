import { saveGitHistory, loadGitHistory, purgeGitHistory } from './gitHistoryStore.mjs'

const usage='Usage: node mcp-server/git-history-cli.mjs <capture|export|purge> <absolute-checkout> <absolute-existing-store-directory> --consent [--limit=N] [--retention-days=N]'
async function main(){
  const [action,repository,store,...flags]=process.argv.slice(2)
  if(!['capture','export','purge'].includes(action)||!repository||!store||!flags.includes('--consent')||new Set(flags).size!==flags.length||flags.some(flag=>flag!=='--consent'&&!(action==='capture'&&/^--(?:limit|retention-days)=\d+$/.test(flag))))throw new Error(usage)
  const option=prefix=>{const matches=flags.filter(flag=>flag.startsWith(prefix));if(matches.length>1)throw new Error(usage);return matches.length?Number(matches[0].slice(prefix.length)):undefined}
  const options={explicitConsent:true,limit:option('--limit='),retentionDays:option('--retention-days=')}
  if(action==='capture'){
    const {file,snapshot}=await saveGitHistory(repository,store,options)
    console.log(JSON.stringify({file,commits:snapshot.commits.length,observations:snapshot.observations.length,head:snapshot.observations.at(-1)?.head,notice:'Local observations, not a verified remote push log.'},null,2))
  }else if(action==='export'){
    const snapshot=await loadGitHistory(repository,store,options)
    if(!snapshot)throw new Error('No stored history. Capture first.')
    console.log(JSON.stringify(snapshot,null,2))
  }else console.log(await purgeGitHistory(repository,store,options)?'Local history record removed.':'No local history record exists.')
}
try {await main()}catch(error){console.error(error instanceof Error?error.message:'History command failed.');process.exitCode=1}
