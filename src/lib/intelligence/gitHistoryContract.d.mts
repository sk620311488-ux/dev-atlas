export const HISTORY_LIMITS: Readonly<{commits:number;changesPerCommit:number;refs:number;observations:number;bytes:number;retentionDays:number}>
export type GitChange={status:string;path:string;previousPath?:string;similarity?:number}
export type GitCommit={id:string;parents:string[];authoredAt:string;committedAt:string;lastObservedAt:string;subject:string;changes:GitChange[];changesIncomplete:boolean}
export type GitRef={name:string;id:string}
export type GitObservation={observedAt:string;head:string|null;branch:string|null;shallow:boolean;refsTruncated:boolean;captureTruncated:boolean;refs:GitRef[]}
export type GitHistory={schemaVersion:1;kind:'local-git-history';repository:{id:string;name:string};updatedAt:string;commits:GitCommit[];observations:GitObservation[]}
export function isCommitId(value:unknown):boolean
export function isHistoryPath(value:unknown):boolean
export function isExcludedHistoryPath(value:unknown):boolean
export function redactHistorySubject(value:string):string
export function validateGitHistory(value:unknown):GitHistory
export function parseGitHistorySnapshot(raw:string):GitHistory
export function compareObservedRefs(before:GitObservation|undefined,after:GitObservation|undefined):{name:string;previous:string|null;id:string|null;kind:'moved'|'appeared'|'disappeared'}[]
