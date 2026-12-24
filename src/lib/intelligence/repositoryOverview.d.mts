import type {AuthorizedGithubGraph} from './authorizedGithubContract.mjs'
import type {RepositoryLayer} from './repositoryLayers.mjs'
export type OverviewNode={id:string;label:string;detail:string;layer:RepositoryLayer;kind:'module'|'file';fileCount:number;internalImports:number}
export type OverviewEdge={from:string;to:string;count:number}
export function buildRepositoryOverview(graph:AuthorizedGithubGraph,byPath:Map<string,RepositoryLayer>,mode?:'modules'|'files'|'module',activeModule?:string):{nodes:OverviewNode[];edges:OverviewEdge[];fileCount:number;totalImports:number;modules:string[]}
export function layoutRepositoryOverview(nodes:OverviewNode[],columns?:number):{items:(OverviewNode&{x:number;y:number})[];width:number;height:number;nodeWidth:number;nodeHeight:number}
