import {createGithubSession} from './githubAppSession.mjs'
import {discoverGithubInstallations,discoverInstallationRepositories,importAuthorizedGithubGraph} from '../../../mcp-server/authorizedGithubImport.mjs'
export async function discoverOAuthGithub({token,signal,fetcher=globalThis.fetch}){
 const session=createGithubSession(token,{signal,fetcher})
 try{
  const found=await discoverGithubInstallations(session)
  const repositories=new Map()
  let truncated=found.truncated||found.installations.length>5
  for(const installation of found.installations.slice(0,5)){
   const listed=await discoverInstallationRepositories(session,installation.id)
   truncated ||= listed.truncated
   for(const repo of listed.repositories){
    if(repositories.size>=500){truncated=true;break}
    repositories.set(repo.name.toLowerCase(),{...repo,installationId:installation.id})
   }
  }
  return {account:found.account,repositories:[...repositories.values()],truncated,installations:found.installations.length}
 }finally{session.disconnect()}
}
export async function importOAuthGithub({token,installationId,repository,branch,consent,signal,fetcher=globalThis.fetch}){
 if(consent!==true)throw Error('Explicit source import consent is required.')
 const session=createGithubSession(token,{signal,fetcher})
 try{return await importAuthorizedGithubGraph(session,{installationId,repository,branch,confirmImport:async selection=>selection.repository.toLowerCase()===repository.toLowerCase(),signal})}
 finally{session.disconnect()}
}
