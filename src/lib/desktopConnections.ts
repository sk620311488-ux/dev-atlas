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
export interface DesktopConnections {
 githubStatus():Promise<GithubConnectionState>
 githubStart(data:{clientId:string;consent:boolean}):Promise<GithubConnectionState>
 githubOpenVerification():Promise<boolean>
 githubRepositories(data:{installationId:number}):Promise<GithubConnectionState>
 githubImport(data:{repository:string;branch:string;consent:boolean}):Promise<AuthorizedGithubGraph>
 githubDisconnect():Promise<GithubConnectionState>
 backendRead(data:{provider:'supabase'|'firebase';projectRef:string;token:string;consent:boolean}):Promise<BackendMetadata>
 backendCancel():Promise<boolean>
}
declare global {interface Window {devAtlasConnections?:DesktopConnections}}
export const getDesktopConnections=()=>typeof window!=='undefined'?window.devAtlasConnections:undefined
