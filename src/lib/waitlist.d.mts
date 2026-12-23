export function normalizeWaitlistEmail(value:unknown):string|null
export function validWaitlistEndpoint(value:unknown):boolean
export function joinWaitlist(options:{endpoint:string|null;publicKey:string|null;email:string;consent:boolean;honey?:string;fetchImpl?:typeof fetch;signal?:AbortSignal}):Promise<boolean>
