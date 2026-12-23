import {createAnalysisEnvelope} from './contracts.mjs'

export const QUERY_LIMITS=Object.freeze({depth:12,results:100,paths:30,visited:2000})
const STARTS=new Set(['api-client-call','edge-function-call','database-client-call'])
const BASE_LIMITATIONS=[
 'Relationships are static candidates and may be incomplete; no runtime request, query, data value, deployment or dispatch was observed.',
 'Direction means source-supported dependency/context, not a proof of causality or breakage.',
 'Path queries return bounded shortest candidate paths rather than every possible route.',
]
function bound(value,fallback,max,label){
 const n=value??fallback
 if(!Number.isInteger(n)||n<1||n>max)throw new RangeError(label+' must be between 1 and '+max+'.')
 return n
}
function repositoryPath(value){
 if(typeof value!=='string'||!value||value.length>1024||value.startsWith('/')||/^[A-Za-z]:/.test(value)||value.includes('\\')||value.split('/').some(p=>!p||p==='.'||p==='..')||/[\x00-\x1f\x7f]/.test(value))throw new Error('Use an exact repository-relative file path.')
 return value
}
export function createArchitectureQueries(graph,{indexedAt=null,indexCoverage=null,partial=false}={}){
 const nodes=new Map(graph.nodes.map(n=>[n.id,n]))
 const forward=new Map(),reverse=new Map()
 for(const edge of graph.edges){
  if(!nodes.has(edge.from)||!nodes.has(edge.to))continue
  if(!forward.has(edge.from))forward.set(edge.from,[])
  if(!reverse.has(edge.to))reverse.set(edge.to,[])
  forward.get(edge.from).push(edge);reverse.get(edge.to).push(edge)
 }
 const sourcePartial=Boolean(partial||graph.summary?.truncated||graph.summary?.skippedFiles||indexCoverage?.fileLimitReached||indexCoverage?.skippedSourceFiles)
 function select({nodeId,filePath}={},types){
  if((nodeId===undefined)===(filePath===undefined))throw new Error('Provide exactly one node_id or file_path.')
  let matches
  if(nodeId!==undefined){
   if(typeof nodeId!=='string'||!nodes.has(nodeId))throw new Error('Node is not in the current architecture snapshot. Refresh and inspect get_full_stack_architecture.')
   matches=[nodes.get(nodeId)]
  }else{
   const normalized=repositoryPath(filePath)
   matches=graph.nodes.filter(n=>n.evidence.path===normalized)
  }
  return types?matches.filter(n=>types.has(n.type)):matches
 }
 function envelope(kind,data,scopeNodes=[],extraEdges=[],extraLimitations=[]){
  const evidence=[],seen=new Set()
  for(const item of [...scopeNodes,...extraEdges]){
   const ev=item.evidence
   if(!ev)continue
   const key=JSON.stringify(ev)
   if(!seen.has(key)&&evidence.length<QUERY_LIMITS.results){seen.add(key);evidence.push(ev)}
  }
  return createAnalysisEnvelope({kind,data:{...data,indexedAt,indexCoverage,sourcePartial,coverage:graph.summary},evidence,limitations:[...BASE_LIMITATIONS,...(graph.limitations??[]),...extraLimitations]})
 }
 function unresolvedFor(paths,limit){
  const all=graph.unresolved.filter(u=>paths.has(u.path))
  return {unresolved:all.slice(0,limit),unresolvedCount:all.length,unresolvedTruncated:all.length>limit}
 }
 function traverse(seeds,direction,maxDepth,limit){
  const index=direction==='upstream'?reverse:forward
  const next=direction==='upstream'?'from':'to'
  const queue=seeds.slice(0,Math.min(limit,QUERY_LIMITS.visited)).map(n=>({id:n.id,depth:0}))
  const visited=new Map(queue.map(n=>[n.id,n.depth])),seedIds=new Set(seeds.map(n=>n.id))
  const links=[],visitedLinks=new Set();let truncated=queue.length<seeds.length
  for(let i=0;i<queue.length;i++){
   const current=queue[i]
   for(const e of index.get(current.id)??[]){
    if(visitedLinks.has(e.id))continue
    if(current.depth>=maxDepth||links.length>=limit){truncated=true;continue}
    const target=e[next]
    if(!visited.has(target)&&visited.size>=Math.min(limit,QUERY_LIMITS.visited)){truncated=true;continue}
    visitedLinks.add(e.id);links.push({...e,depth:current.depth+1})
    if(!visited.has(target)){visited.set(target,current.depth+1);queue.push({id:target,depth:current.depth+1})}
   }
  }
  return {nodes:[...visited].filter(([id])=>!seedIds.has(id)).map(([id,depth])=>({...nodes.get(id),depth})),edges:links,truncated}
 }
 function context(kind,seeds,{maxDepth=6,limit=50}={},extra={}){
  maxDepth=bound(maxDepth,6,QUERY_LIMITS.depth,'Depth');limit=bound(limit,50,QUERY_LIMITS.results,'Limit')
  const selected=seeds.slice(0,limit)
  const upstream=traverse(selected,'upstream',maxDepth,limit),downstream=traverse(selected,'downstream',maxDepth,limit)
  const all=[...selected,...upstream.nodes,...downstream.nodes],paths=new Set([...all.map(n=>n.evidence.path),...(extra.filePath?[extra.filePath]:[])])
  const unresolved=unresolvedFor(paths,limit)
  return envelope(kind,{...extra,matchedNodes:selected,matchCount:seeds.length,upstream,downstream,...unresolved,truncated:unresolved.unresolvedTruncated||sourcePartial||seeds.length>selected.length||upstream.truncated||downstream.truncated},all,[...upstream.edges,...downstream.edges])
 }
 // Bounded BFS returns shortest candidate chains; no Cartesian enumeration.
 function chains(seeds,target,maxDepth,limit){
  const results=[],seenTargets=new Set();let truncated=false,visits=0
  for(const seed of seeds){
   const queue=[{id:seed.id,depth:0}],parent=new Map([[seed.id,null]])
   for(let i=0;i<queue.length;i++){
    if(visits++>=QUERY_LIMITS.visited){truncated=true;return {paths:results,truncated}}
    const cur=queue[i],node=nodes.get(cur.id)
    if(cur.depth>0&&target(node)&&!seenTargets.has(seed.id+'\0'+cur.id)){
     if(results.length>=limit){truncated=true;return {paths:results,truncated}}
     const steps=[],pathNodes=[node];let id=cur.id
     while(parent.get(id)){const edge=parent.get(id);steps.unshift(edge);id=edge.from;pathNodes.unshift(nodes.get(id))}
     seenTargets.add(seed.id+'\0'+cur.id)
     results.push({start:seed.id,end:cur.id,nodes:pathNodes,steps,status:steps.every(e=>e.status==='verified')?'verified':'inferred',explanation:steps.map(e=>nodes.get(e.from).label+' → '+nodes.get(e.to).label+' ('+e.type+')')})
     if(node.type==='database-object')continue
    }
    for(const edge of forward.get(cur.id)??[]){
     if(parent.has(edge.to))continue
     if(cur.depth>=maxDepth||queue.length>=QUERY_LIMITS.visited){truncated=true;continue}
     parent.set(edge.to,edge);queue.push({id:edge.to,depth:cur.depth+1})
    }
   }
  }
  return {paths:results,truncated}
 }
 function flow(kind,seeds,target,{maxDepth=8,limit=15,filePath}={},extra={}){
  maxDepth=bound(maxDepth,8,QUERY_LIMITS.depth,'Depth');limit=bound(limit,15,QUERY_LIMITS.paths,'Path limit')
  const chosen=seeds.slice(0,limit),found=chains(chosen,target,maxDepth,limit)
  // Include bounded downstream context even when no complete chain is found.
  const downstream=traverse(chosen,'downstream',maxDepth,QUERY_LIMITS.results)
  const all=[...chosen,...downstream.nodes,...found.paths.flatMap(p=>p.nodes)],evidence=found.paths.flatMap(p=>p.steps)
  const paths=new Set([...all.map(n=>n.evidence.path),...(filePath?[filePath]:[])])
  const unresolved=unresolvedFor(paths,QUERY_LIMITS.results)
  return envelope(kind,{...extra,startNodes:chosen,matchCount:seeds.length,paths:found.paths,downstream, ...unresolved,truncated:sourcePartial||found.truncated||downstream.truncated||seeds.length>chosen.length||unresolved.unresolvedTruncated},all,[...evidence,...downstream.edges])
 }
 return {
  traceFrontendToDatabase(options={}){return flow('frontend-to-database',select(options,STARTS),n=>n.type==='database-object',options)},
  explainDataFlow(options={}){
   const seeds=select(options)
   let target
   if(options.targetNodeId!==undefined){
    if(!nodes.has(options.targetNodeId))throw new Error('Target node is not in the current architecture snapshot.')
    target=n=>n.id===options.targetNodeId
   }else target=n=>n.type==='database-object'||n.type==='edge-function'||!(forward.get(n.id)?.length)
   return flow('data-flow-explanation',seeds,target,options,{targetNodeId:options.targetNodeId??null})
  },
  getApiBackendMapping({filePath,limit=50}={}){
   limit=bound(limit,50,QUERY_LIMITS.results,'Limit')
   const selectedPath=filePath===undefined?null:repositoryPath(filePath)
   const calls=graph.nodes.filter(n=>n.type==='api-client-call'&&(!selectedPath||n.evidence.path===selectedPath))
   const mappings=calls.slice(0,limit).map(call=>{
    const matching=(forward.get(call.id)||[]).filter(e=>e.type==='client-requests-route')
    return {call,routes:matching.slice(0,limit).map(relationship=>{
     const route=nodes.get(relationship.to),handlers=(forward.get(route.id)||[]).filter(e=>e.type==='route-handles')
     return {route,relationship,handlers:handlers.slice(0,limit).map(edge=>({node:nodes.get(edge.to),relationship:edge})),truncated:handlers.length>limit}
    }),status:matching.length?'inferred':'unresolved',truncated:matching.length>limit}
   })
   const allRoutes=graph.nodes.filter(n=>n.type==='backend-route'&&(!selectedPath||n.evidence.path===selectedPath))
   const routes=allRoutes.slice(0,limit)
   const all=mappings.flatMap(m=>[m.call,...m.routes.flatMap(r=>[r.route,...r.handlers.map(h=>h.node)])]).concat(routes)
   const links=mappings.flatMap(m=>m.routes.flatMap(r=>[r.relationship,...r.handlers.map(h=>h.relationship)]))
   const paths=new Set([...all.map(n=>n.evidence.path),...(selectedPath?[selectedPath]:[])])
   const unresolved=unresolvedFor(paths,limit)
   return envelope('api-backend-mapping',{mappings,routes,callCount:calls.length,routeCount:allRoutes.length,...unresolved,truncated:sourcePartial||calls.length>limit||allRoutes.length>limit||unresolved.unresolvedTruncated||mappings.some(m=>m.truncated||m.routes.some(r=>r.truncated))},all,links)
  },
  analyzeSqlImpact({tableName,...options}={}){
   if(typeof tableName!=='string'||!/^[A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)?$/.test(tableName)||tableName.length>256)throw new Error('Provide a literal table name, optionally schema-qualified.')
   const match=graph.nodes.filter(n=>n.type==='database-object'&&(n.label===tableName||!tableName.includes('.')&&n.label.endsWith('.'+tableName)))
   // Duplicate declarations are reported but not merged into a false impact graph.
   if(match.length>1)return envelope('sql-impact',{tableName,ambiguous:true,matchedNodes:match.slice(0,QUERY_LIMITS.results),matchCount:match.length,upstream:{nodes:[],edges:[]},downstream:{nodes:[],edges:[]},truncated:sourcePartial||match.length>QUERY_LIMITS.results},match,[],['Multiple table declarations match; disambiguate using a node ID with get_cross_layer_impact.'])
   return context('sql-impact',match,options,{tableName,ambiguous:false})
  },
  getEdgeFunctionContext({functionName,...options}={}){
   if(typeof functionName!=='string'||!(/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/).test(functionName))throw new Error('Provide a literal local Edge Function name.')
   const matches=graph.nodes.filter(n=>n.type==='edge-function'&&n.label===functionName)
   if(matches.length>1)return envelope('edge-function-context',{functionName,ambiguous:true,matchedNodes:matches.slice(0,QUERY_LIMITS.results),matchCount:matches.length,truncated:sourcePartial||matches.length>QUERY_LIMITS.results},matches,[],['Multiple local function entries match. Use get_cross_layer_impact with a node ID.'])
   return context('edge-function-context',matches,options,{functionName,ambiguous:false})
  },
  getCrossLayerImpact(options={}){return context('cross-layer-impact',select(options),options,{filePath:options.filePath??null})},
 }
}
