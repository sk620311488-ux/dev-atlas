import {allowsReadOnlyInstallation} from '../src/lib/intelligence/githubAppSession.mjs'

import {isGithubFullName} from '../src/lib/intelligence/authorizedGithubContract.mjs'
import {validBranch,scanAuthorizedRepository} from '../src/lib/intelligence/authorizedGithubScan.mjs'
const LOGIN=/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/
export async function discoverGithubInstallations(session){
 const profile=await session.get('/user',{},128*1024)
 if(typeof profile?.login!=='string'||!LOGIN.test(profile.login))throw new Error('GitHub account identity could not be verified.')
 const data=await session.get('/user/installations',{per_page:100,page:1})
 if(!Array.isArray(data?.installations))throw new Error('Invalid GitHub installations response.')
 const installations=data.installations.slice(0,100).filter(allowsReadOnlyInstallation).map(item=>({id:item.id,account:LOGIN.test(item.account?.login??'')?item.account.login:'(unknown)',selection:item.repository_selection==='selected'?'selected':'all'}))
 return {account:profile.login,installations,truncated:Number(data.total_count)>100}
}
export async function discoverInstallationRepositories(session,installationId){
 if(!Number.isSafeInteger(installationId)||installationId<1)throw new Error('Select a valid installation.')
 // Check fresh installation permissions, not a caller-provided permission flag.
 const available=await discoverGithubInstallations(session)
 if(!available.installations.some(item=>item.id===installationId))throw new Error('Installation is unavailable or is not limited to Contents and Metadata read access.')
 const repositories=[]
 let truncated=false
 for(let page=1;page<=2;page++){
  const data=await session.get('/user/installations/'+installationId+'/repositories',{per_page:100,page})
  if(!Array.isArray(data?.repositories))throw new Error('Invalid GitHub repository list.')
  for(const item of data.repositories.slice(0,100)){
   if(isGithubFullName(item.full_name)&&validBranch(item.default_branch)&&item.permissions?.pull===true)repositories.push({name:item.full_name,branch:item.default_branch,private:item.private===true})
  }
  if(data.repositories.length<100)break
  if(page===2)truncated=Number(data.total_count)>200||data.repositories.length===100
 }
 return {account:available.account,repositories,truncated}
}
export async function importAuthorizedGithubGraph(session,{installationId,repository,branch,confirmImport,signal}={}){
 if(!isGithubFullName(repository)||typeof confirmImport!=='function')throw new Error('Select an authorized repository and explicitly confirm source import.')
 const discovery=await discoverInstallationRepositories(session,installationId)
 const selected=discovery.repositories.find(item=>item.name.toLowerCase()===repository.toLowerCase())
 if(!selected)throw new Error('Selected repository is not in the authorized installation discovery window.')
 const selectedBranch=branch||selected.branch
 if(!validBranch(selectedBranch))throw new Error('Invalid branch name.')
 if(await confirmImport({account:discovery.account,repository:selected.name,branch:selectedBranch,private:selected.private})!==true)throw new Error('Private repository import canceled.')
 if(signal?.aborted)throw new Error('Private repository import canceled.')
 return scanAuthorizedRepository(session,selected,selectedBranch,signal)
}
