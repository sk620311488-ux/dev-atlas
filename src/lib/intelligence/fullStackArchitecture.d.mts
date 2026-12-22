export const FULL_STACK_LIMITS: Readonly<{files:number;fileBytes:number;totalBytes:number;nodes:number;edges:number;unresolved:number;tokens:number;totalTokens:number}>
export function isFullStackSourcePath(path:unknown):boolean
export type FullStackFile = {path:string;content:string}
export type Evidence = {path:string;lineStart:number;lineEnd:number;status:'verified'|'inferred'|'unresolved'|'runtime-observed';method:string}
export type FullStackNode = {id:string;type:string;label:string;evidence:Evidence}
export type FullStackEdge = {id:string;type:string;from:string;to:string;status:Evidence['status'];detail:string;evidence:Evidence}
export type FullStackUnresolved = {kind:string;path:string;line:number;target:string;reason:string}
export type FullStackResult = {schemaVersion:number;kind:string;generatedAt:string;nodes:FullStackNode[];edges:FullStackEdge[];unresolved:FullStackUnresolved[];summary:{sourceFiles:number;skippedFiles:number;nodes:number;edges:number;unresolved:number;routes:number;databaseObjects:number;truncated:boolean};limitations:string[]}
export function analyzeFullStackArchitecture(inputFiles:FullStackFile[]):FullStackResult
