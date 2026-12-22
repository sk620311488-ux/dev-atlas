import { analyzeFullStackArchitecture } from '../../lib/intelligence/fullStackArchitecture.mjs'
import type { FullStackFile, FullStackResult } from '../../lib/intelligence/fullStackArchitecture.mjs'

type Reply = {result:FullStackResult}|{error:string}
const worker = self as unknown as {
  onmessage: ((event:MessageEvent<FullStackFile[]>)=>void)|null
  postMessage: (reply:Reply)=>void
}
worker.onmessage = ({data}) => {
  try { worker.postMessage({result:analyzeFullStackArchitecture(data)}) }
  catch(error) { worker.postMessage({error:error instanceof Error?error.message:'Analysis failed.'}) }
}
