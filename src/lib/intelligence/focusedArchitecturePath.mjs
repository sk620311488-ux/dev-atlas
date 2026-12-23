// Return one bounded, actual connected candidate path around a selected node.
// No layout/path guessing: every step references an existing graph edge.
export function focusedArchitecturePath(graph,selectedId,maxSteps=6){
 if(!graph||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>12)return {nodes:[],edges:[]}
 const nodes=new Map(graph.nodes.map(n=>[n.id,n]))
 if(!nodes.has(selectedId))return {nodes:[],edges:[]}
 const forward=new Map(),reverse=new Map()
 for(const edge of graph.edges){
  if(!nodes.has(edge.from)||!nodes.has(edge.to))continue
  const out=forward.get(edge.from)||[];out.push(edge);forward.set(edge.from,out)
  const into=reverse.get(edge.to)||[];into.push(edge);reverse.set(edge.to,into)
 }
 const seen=new Set([selectedId]),before=[],after=[]
 let cursor=selectedId
 for(let i=0;i<Math.ceil(maxSteps/2);i++){
  const edge=(reverse.get(cursor)||[]).find(e=>!seen.has(e.from))
  if(!edge)break
  before.unshift(edge);cursor=edge.from;seen.add(cursor)
 }
 cursor=selectedId
 for(let i=before.length;i<maxSteps;i++){
  const edge=(forward.get(cursor)||[]).find(e=>!seen.has(e.to))
  if(!edge)break
  after.push(edge);cursor=edge.to;seen.add(cursor)
 }
 const edges=[...before,...after]
 return {nodes:edges.length?[nodes.get(edges[0].from),...edges.map(e=>nodes.get(e.to))]:[nodes.get(selectedId)],edges}
}
