export const AUTHORIZED_GRAPH_LIMITS=Object.freeze({files:200,edges:4000,nodes:3000,bytes:8*1024*1024})
const sha=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value)
const str=(value,max)=>typeof value==='string'&&value.length>0&&value.length<=max&&!/[\x00-\x1f\x7f]/.test(value)
export function isGithubFullName(value){return typeof value==='string'&&/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9_.-]{1,100}$/.test(value)&&!value.split('/').some(p=>p==='.'||p==='..')}
export function isAuthorizedSourcePath(value){
 return str(value,512)&&!value.startsWith('/')&&!value.includes('\\')&&!/^[A-Za-z]:/.test(value)&&!value.split('/').some(p=>!p||p==='.'||p==='..'||p.startsWith('.')||/^(?:node_modules|dist|build|coverage|vendor|target|venv|credentials?|secrets?)(?:\..*)?$/i.test(p))&&!/\.(?:pem|key|p12|pfx|keystore)$/i.test(value)
}
const invalid=()=>{throw new Error('Invalid authorized GitHub graph snapshot.')}
export function validateAuthorizedGraph(value){
 if(!value||value.kind!=='authorized-github-graph'||value.schemaVersion!==1||!isGithubFullName(value.repository)||!str(value.branch,256)||!sha(value.commit)||!str(value.generatedAt,40)||!Number.isFinite(Date.parse(value.generatedAt))||!Array.isArray(value.files)||value.files.length>AUTHORIZED_GRAPH_LIMITS.files||!Array.isArray(value.dependencies)||value.dependencies.length>AUTHORIZED_GRAPH_LIMITS.edges||!Array.isArray(value.nodes)||value.nodes.length>AUTHORIZED_GRAPH_LIMITS.nodes||!Array.isArray(value.edges)||value.edges.length>AUTHORIZED_GRAPH_LIMITS.edges||typeof value.partial!=='boolean')invalid()
 const files=value.files.map(file=>{if(!file||!isAuthorizedSourcePath(file.path)||!str(file.language,32))invalid();return {path:file.path,language:file.language}})
 const paths=new Set(files.map(f=>f.path));if(paths.size!==files.length)invalid()
 const dependencies=value.dependencies.map(edge=>{if(!edge||!paths.has(edge.from)||!paths.has(edge.to)||!Number.isInteger(edge.line)||edge.line<1)invalid();return {from:edge.from,to:edge.to,line:edge.line,status:'verified'}})
 const nodes=value.nodes.map(node=>{if(!node||!str(node.id,900)||!str(node.label,512)||!str(node.type,80)||!paths.has(node.path)||!Number.isInteger(node.line)||node.line<1||!['verified','inferred'].includes(node.status))invalid();return {id:node.id,label:node.label,type:node.type,path:node.path,line:node.line,status:node.status}})
 const ids=new Set(nodes.map(n=>n.id));if(ids.size!==nodes.length)invalid()
 const edges=value.edges.map(edge=>{if(!edge||!str(edge.id,2000)||!ids.has(edge.from)||!ids.has(edge.to)||!str(edge.type,80)||!paths.has(edge.path)||!Number.isInteger(edge.line)||edge.line<1||!['verified','inferred'].includes(edge.status))invalid();return {id:edge.id,from:edge.from,to:edge.to,type:edge.type,path:edge.path,line:edge.line,status:edge.status}})
 return {schemaVersion:1,kind:'authorized-github-graph',repository:value.repository,branch:value.branch,commit:value.commit,generatedAt:value.generatedAt,files,dependencies,nodes,edges,partial:value.partial}
}
export function parseAuthorizedGraph(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>AUTHORIZED_GRAPH_LIMITS.bytes)throw new Error('Authorized graph exceeds the 8 MiB limit.')
 try{return validateAuthorizedGraph(JSON.parse(raw))}catch{invalid()}
}
