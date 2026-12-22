export const AUTHORIZED_GRAPH_LIMITS: Readonly<{files:number;edges:number;nodes:number;bytes:number}>
export type AuthorizedGithubGraph={schemaVersion:1;kind:'authorized-github-graph';repository:string;branch:string;commit:string;generatedAt:string;files:{path:string;language:string}[];dependencies:{from:string;to:string;line:number;status:'verified'}[];nodes:{id:string;label:string;type:string;path:string;line:number;status:'inferred'|'verified'}[];edges:{id:string;from:string;to:string;type:string;path:string;line:number;status:'inferred'|'verified'}[];partial:boolean}
export function isGithubFullName(value:unknown):boolean
export function isAuthorizedSourcePath(value:unknown):boolean
export function validateAuthorizedGraph(value:unknown):AuthorizedGithubGraph
export function parseAuthorizedGraph(raw:string):AuthorizedGithubGraph
