import type {FullStackResult,FullStackNode,FullStackEdge} from './fullStackArchitecture.mjs'
export function focusedArchitecturePath(graph:FullStackResult|null,selectedId:string,maxSteps?:number):{nodes:FullStackNode[];edges:FullStackEdge[]}
