import type {BackendMetadata} from '../desktopConnections'
export type OAuthProjectList={projects:{ref:string;name:string}[];truncated:boolean}
export function discoverOAuthBackendProjects(input:{provider:'supabase'|'firebase';token:string;signal?:AbortSignal;fetcher?:typeof fetch}):Promise<OAuthProjectList>
export function readOAuthBackendGraph(input:{provider:'supabase'|'firebase';projectRef:string;token:string;consent:boolean;signal?:AbortSignal;fetcher?:typeof fetch}):Promise<BackendMetadata>
