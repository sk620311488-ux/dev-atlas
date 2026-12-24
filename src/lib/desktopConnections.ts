import type {OAuthGithubDiscovery} from './intelligence/oauthGithub.mjs'
import type {OAuthProvider,OAuthConfig,OAuthGrant} from './intelligence/oauthProtocol.mjs'
import type {AuthorizedGithubGraph} from './intelligence/authorizedGithubContract.mjs'
export type GithubConnectionState={
 phase:'idle'|'authorizing'|'waiting'|'connected'|'error'
 code:{userCode:string;expiresIn:number}|null
 account:string|null
 installations:{id:number;account:string;selection:'selected'|'all'}[]
 repositories:{name:string;branch:string;private:boolean}[]
 installationId:number|null
 truncated:boolean;error:string|null;busy:boolean
}
export type BackendMetadata={
 schemaVersion:1;kind:'backend-metadata';provider:'supabase'|'firebase';projectRef:string;status:'runtime-observed';observedAt:string
 metadata:{objects:{name:string;columns:string[]}[];truncated:boolean}|{projectId:string;state:string}
 limitations:string[]
}
export type RememberedGithubState={discovery:OAuthGithubDiscovery;remembered:boolean;expiresAt:number}
export type SavedGraph={id:string;repository:string;branch:string;commit:string;generatedAt:string;files:number}
export interface DesktopConnections {
 rememberAvailable():Promise<boolean>
 rememberResume():Promise<RememberedGithubState|null>
 rememberAuthorize(data:{remember:boolean;consent:true}):Promise<RememberedGithubState>
 rememberImport(data:{repository:string;branch:string;installationId:number;consent:true}):Promise<AuthorizedGithubGraph>
 rememberForget():Promise<boolean>
 rememberCancel():Promise<boolean>
 graphList():Promise<SavedGraph[]>
 graphSave(graph:AuthorizedGithubGraph):Promise<SavedGraph>
 graphLoad(data:{id:string}):Promise<AuthorizedGithubGraph>
 graphDelete(data:{id:string}):Promise<void>
 chooseFolder():Promise<string|null>
 chooseCli():Promise<string|null>
 mcpInfo():Promise<{cliPath:string;installed:boolean}>
 exportGraph(data:{id:string}):Promise<string|null>
 githubStatus():Promise<GithubConnectionState>
 githubStart(data:{clientId:string;consent:boolean}):Promise<GithubConnectionState>
 githubOpenVerification():Promise<boolean>
 githubRepositories(data:{installationId:number}):Promise<GithubConnectionState>
 githubImport(data:{repository:string;branch:string;consent:boolean}):Promise<AuthorizedGithubGraph>
 githubDisconnect():Promise<GithubConnectionState>
 backendRead(data:{provider:'supabase'|'firebase';projectRef:string;token:string;consent:boolean}):Promise<BackendMetadata>
 backendProjects(data:{provider:'supabase'|'firebase';token:string;consent:boolean}):Promise<{projects:{ref:string;name:string}[];truncated:boolean}>
 backendCancel():Promise<boolean>
 oauthConfig():Promise<OAuthConfig>
 oauthAuthorize(data:{provider:OAuthProvider;consent:boolean}):Promise<OAuthGrant>
 oauthCancel():Promise<boolean>
 oauthGithubDiscover(data:{token:string;consent:boolean}):Promise<OAuthGithubDiscovery>
 oauthGithubImport(data:{token:string;installationId:number;repository:string;branch:string;consent:boolean}):Promise<AuthorizedGithubGraph>
}
declare global {interface Window {devAtlasConnections?:DesktopConnections}}
export const getDesktopConnections=()=>typeof window!=='undefined'?window.devAtlasConnections:undefined
