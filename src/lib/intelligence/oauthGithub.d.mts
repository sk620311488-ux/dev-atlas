import type {AuthorizedGithubGraph} from './authorizedGithubContract.mjs'
export type OAuthGithubDiscovery={account:string;repositories:{name:string;branch:string;private:boolean;installationId:number}[];truncated:boolean;installations:number}
export function discoverOAuthGithub(input:{token:string;signal?:AbortSignal;fetcher?:typeof fetch}):Promise<OAuthGithubDiscovery>
export function importOAuthGithub(input:{token:string;installationId:number;repository:string;branch?:string;consent:boolean;signal?:AbortSignal;fetcher?:typeof fetch}):Promise<AuthorizedGithubGraph>
