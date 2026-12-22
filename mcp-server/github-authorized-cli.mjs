import {createInterface} from 'node:readline/promises'
import {stdin,stdout,stderr} from 'node:process'
import {open,unlink,realpath,stat} from 'node:fs/promises'
import path from 'node:path'
import {authorizeGithubDevice} from './githubDeviceAuthorization.mjs'
import {discoverGithubInstallations,discoverInstallationRepositories,importAuthorizedGithubGraph} from './authorizedGithubImport.mjs'

const controller=new AbortController()
process.once('SIGINT',()=>controller.abort())
const usage='Usage: node mcp-server/github-authorized-cli.mjs <GitHub-App-client-id> <absolute-new-graph.json> --consent'
async function main(){
 const [clientId,output,consent,...rest]=process.argv.slice(2)
 if(!clientId||!output||consent!=='--consent'||rest.length||!path.isAbsolute(output)||path.extname(output).toLowerCase()!=='.json'||!stdin.isTTY)throw new Error(usage+' (interactive local terminal required)')
 const directory=await realpath(path.dirname(output))
 if(!(await stat(directory)).isDirectory())throw new Error('Select an existing private output directory.')
 const target=path.join(directory,path.basename(output))
 const prompt=createInterface({input:stdin,output:stderr})
 let session
 try{
  stderr.write('Only use a GitHub App with device flow, expiring user tokens, Contents read and Metadata read permissions. Review the application and selected repository access on GitHub. No credential is saved by DevAtlas.\n')
  session=await authorizeGithubDevice({clientId,explicitConsent:true,signal:controller.signal,onCode:({verificationUrl,userCode})=>stderr.write('Open '+verificationUrl+' and enter the one-time code '+userCode+' locally. Do not share it.\n')})
  const discovery=await discoverGithubInstallations(session)
  if(!discovery.installations.length)throw new Error('No authorized read-only installations found. Check the GitHub App permissions and installation.')
  stderr.write('Authenticated as '+discovery.account+'\n')
  for(const item of discovery.installations)stderr.write(item.id+' · '+item.account+' · '+item.selection+' repositories\n')
  const installationId=Number(await prompt.question('Select installation ID: ',{signal:controller.signal}))
  if(!discovery.installations.some(item=>item.id===installationId))throw new Error('Installation was not listed.')
  const repositories=await discoverInstallationRepositories(session,installationId)
  for(const repo of repositories.repositories)stderr.write(repo.name+' · '+(repo.private?'private':'public')+' · '+repo.branch+'\n')
  if(repositories.truncated)stderr.write('Repository discovery is bounded to the first 200 entries.\n')
  const repository=(await prompt.question('Select exact owner/repository: ',{signal:controller.signal})).trim()
  const branch=(await prompt.question('Branch (leave blank for default): ',{signal:controller.signal})).trim()
  const graph=await importAuthorizedGithubGraph(session,{installationId,repository,branch,signal:controller.signal,confirmImport:async selection=>{
   stderr.write('Account: '+selection.account+' · Repository: '+selection.repository+' · Branch: '+selection.branch+'\nRead supported source files to build a local graph; only metadata will be exported to '+target+'.\n')
   return (await prompt.question('Type the exact repository name to consent: ',{signal:controller.signal})).trim()===selection.repository
  }})
  if(controller.signal.aborted)throw new Error('Import canceled.')
  let handle
  try{handle=await open(target,'wx',0o600);await handle.writeFile(JSON.stringify(graph),'utf8');await handle.sync()}
  catch(error){if(handle){await handle.close();handle=null;await unlink(target).catch(()=>{})}throw new Error('Graph export failed or output already exists. No existing file was overwritten.')}
  finally{await handle?.close()}
  stdout.write(JSON.stringify({repository:graph.repository,commit:graph.commit,files:graph.files.length,output:target,partial:graph.partial})+'\n')
 }finally{session?.disconnect();prompt.close()}
}
try{await main()}catch(error){stderr.write((error instanceof Error?error.message:'Authorized GitHub import failed.')+'\n');process.exitCode=1}
