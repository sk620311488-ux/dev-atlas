// These are evidence-based classifications, not a guarantee of complete architecture.
const backendTypes=new Set(['backend-route','backend-handler','backend-service','edge-function','database-object'])
const frontendPath=/(^|\/)(frontend|client|web|ui|screens|widgets|components|views|pages)(\/|$)|\.(tsx|jsx|vue|svelte|html|css|scss)$/i
const backendPath=/(^|\/)(backend|server|controllers|routes|migrations|supabase|functions)(\/|$)|\.sql$/i
export function classifyRepositoryLayers(graph){
 const files=new Map(graph.files.map(file=>[file.path,{frontend:frontendPath.test(file.path),backend:backendPath.test(file.path)}]))
 for(const node of graph.nodes){
  const evidence=files.get(node.path)
  if(evidence&&backendTypes.has(node.type))evidence.backend=true
 }
 const byPath=new Map([...files].map(([path,e])=>[path,e.frontend&&e.backend?'both':e.frontend?'frontend':e.backend?'backend':'unclassified']))
 const frontendCount=[...files.values()].filter(e=>e.frontend).length
 const backendCount=[...files.values()].filter(e=>e.backend).length
 const unclassifiedCount=[...byPath.values()].filter(e=>e==='unclassified').length
 const databaseSignals=graph.nodes.filter(n=>['database-client-call','database-object','edge-function','edge-function-call'].includes(n.type)).length
 return {byPath,frontendCount,backendCount,unclassifiedCount,databaseSignals,kind:frontendCount&&backendCount?'full-stack':frontendCount?'frontend':backendCount?'backend':'undetermined'}
}
