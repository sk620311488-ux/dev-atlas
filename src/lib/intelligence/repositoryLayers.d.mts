import type {AuthorizedGithubGraph} from './authorizedGithubContract.mjs'
export type RepositoryLayer='frontend'|'backend'|'both'|'unclassified'
export function classifyRepositoryLayers(graph:AuthorizedGithubGraph):{byPath:Map<string,RepositoryLayer>;frontendCount:number;backendCount:number;unclassifiedCount:number;databaseSignals:number;kind:'full-stack'|'frontend'|'backend'|'undetermined'}
