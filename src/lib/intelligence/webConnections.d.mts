import type {AuthorizedGithubGraph} from './authorizedGithubContract.mjs'
import type {BackendMetadata} from '../desktopConnections'
export function importWebGithubGraph(input:{repository:string;branch?:string;token:string;consent:boolean;signal?:AbortSignal;fetchImpl?:typeof fetch}):Promise<{account:string;graph:AuthorizedGithubGraph}>
export function readWebBackendMetadata(input:{provider:'supabase'|'firebase';projectRef:string;token:string;consent:boolean;signal?:AbortSignal;fetchImpl?:typeof fetch}):Promise<BackendMetadata>
