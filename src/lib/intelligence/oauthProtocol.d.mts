export type OAuthProvider='github'|'supabase'|'firebase'
export type OAuthConfig=Record<OAuthProvider,{clientId:string;installUrl?:string}|null>
export type OAuthGrant={accessToken:string;expiresIn:number}
export const OAUTH_CALLBACK:string
export function newOauthVerifier():string
export function oauthChallenge(verifier:string):Promise<string>
export function oauthState(nonce:string,port?:number):string
export function parseOAuthState(value:unknown):{mode:'web'|'desktop';nonce:string;port?:number}|null
export function authorizationUrl(provider:OAuthProvider,clientId:string,state:string,challenge:string):string
export function validAuthorizationCode(value:unknown):boolean
export function getOAuthConfiguration(options?:{signal?:AbortSignal;fetcher?:typeof fetch}):Promise<OAuthConfig>
export function exchangeOAuthCode(provider:OAuthProvider,code:string,verifier:string,options?:{signal?:AbortSignal;fetcher?:typeof fetch}):Promise<OAuthGrant>
