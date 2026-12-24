// A bounded graph of the imported snapshot; no guessed relationship edges.
function moduleFor(path) {
 const parts=path.split('/')
 if(parts.length===1)return '(root)'
 return ['src','lib','app','packages'].includes(parts[0])&&parts.length>2?parts.slice(0,2).join('/'):parts[0]
}
export function buildRepositoryOverview(graph,byPath,mode='modules',activeModule=''){
 const modules=new Map(), moduleByFile=new Map()
 for(const file of graph.files){
  const key=moduleFor(file.path)
  if(!modules.has(key))modules.set(key,{id:key,files:[],layers:new Set(),internalImports:0})
  const mod=modules.get(key);mod.files.push(file);mod.layers.add(byPath.get(file.path)||'unclassified');moduleByFile.set(file.path,key)
 }
 const sorted=[...modules.values()].sort((a,b)=>a.id.localeCompare(b.id))
 const aggregate=new Map()
 let totalImports=0
 for(const edge of graph.dependencies){
  const from=moduleByFile.get(edge.from),to=moduleByFile.get(edge.to)
  if(!from||!to)continue
  totalImports++
  if(from===to){modules.get(from).internalImports++;continue}
  const key=JSON.stringify([from,to])
  if(!aggregate.has(key))aggregate.set(key,{from,to,count:0})
  aggregate.get(key).count++
 }
 if(mode==='modules'){
  const nodes=sorted.map(mod=>{
   const known=[...mod.layers].filter(layer=>layer!=='unclassified')
   const layer=known.length===0?'unclassified':known.length===1?known[0]:'both'
   return {id:mod.id,label:mod.id,detail:mod.files.length+' files · '+mod.internalImports+' internal imports',layer,kind:'module',fileCount:mod.files.length,internalImports:mod.internalImports}
  })
  return {nodes,edges:[...aggregate.values()],fileCount:graph.files.length,totalImports,modules:sorted.map(m=>m.id)}
 }
 const active=mode==='module'&&modules.has(activeModule)?activeModule:null
 const visible=new Set(active?modules.get(active).files.map(f=>f.path):graph.files.map(f=>f.path))
 if(active){for(const edge of graph.dependencies){if(moduleByFile.get(edge.from)===active)visible.add(edge.to);if(moduleByFile.get(edge.to)===active)visible.add(edge.from)}}
 const nodes=sorted.flatMap(mod=>mod.files.filter(f=>visible.has(f.path)).sort((a,b)=>a.path.localeCompare(b.path)).map(file=>({id:file.path,label:file.path.split('/').at(-1),detail:file.path,layer:byPath.get(file.path)||'unclassified',kind:'file',fileCount:1,internalImports:0})))
 const pairs=new Map()
 for(const edge of graph.dependencies){
  if(!visible.has(edge.from)||!visible.has(edge.to))continue
  if(active&&moduleByFile.get(edge.from)!==active&&moduleByFile.get(edge.to)!==active)continue
  const key=JSON.stringify([edge.from,edge.to])
  if(!pairs.has(key))pairs.set(key,{from:edge.from,to:edge.to,count:0})
  pairs.get(key).count++
 }
 return {nodes,edges:[...pairs.values()],fileCount:nodes.length,totalImports:[...pairs.values()].reduce((sum,e)=>sum+e.count,0),modules:sorted.map(m=>m.id)}
}
export function layoutRepositoryOverview(nodes,columns=3){
 const w=210,h=76,gapX=52,gapY=48,pad=24
 const cols=Math.max(1,Math.min(columns,nodes.length||1))
 const items=nodes.map((node,i)=>({...node,x:pad+(i%cols)*(w+gapX),y:pad+Math.floor(i/cols)*(h+gapY)}))
 return {items,width:pad*2+cols*w+(cols-1)*gapX,height:pad*2+Math.max(1,Math.ceil(nodes.length/cols))*h+(Math.max(1,Math.ceil(nodes.length/cols))-1)*gapY,nodeWidth:w,nodeHeight:h}
}
