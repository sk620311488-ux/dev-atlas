// Persist only verified import metadata and unresolved references, tied to the
// exact index generation. Never silently rebuild a multilingual graph from the
// Dart/Python-only incremental import cache.
export const REPOSITORY_RELATIONSHIP_KEY='dev-atlas.repository-relationships.v1'
const MAX_BYTES=2*1024*1024
const validLine=n=>Number.isInteger(n)&&n>0
const text=v=>typeof v==='string'
function storageDefault(){try{return globalThis.localStorage??null}catch{return null}}
function validGraph(graph,index){
 if(graph?.schemaVersion!==1||!Array.isArray(graph.edges)||!Array.isArray(graph.unresolved)||!graph.summary)return false
 const paths=new Set(index.files.filter(f=>f.kind==='source').map(f=>f.path))
 const summary=graph.summary
 if(!['filesAnalysed','verifiedEdges','unresolvedImports','pythonEdges','dartEdges'].every(k=>Number.isInteger(summary[k])&&summary[k]>=0)||summary.verifiedEdges!==graph.edges.length||summary.unresolvedImports!==graph.unresolved.length)return false
 return graph.edges.every(e=>e&&text(e.id)&&paths.has(e.from)&&paths.has(e.to)&&validLine(e.line)&&e.status==='verified'&&e.evidence?.path===e.from&&e.evidence?.line===e.line&&['dart','python','javascript','typescript','java','go','rust'].includes(e.language)&&text(e.statement)&&text(e.specifier)&&text(e.kind))&&graph.unresolved.every(e=>e&&paths.has(e.from)&&validLine(e.line)&&text(e.specifier)&&text(e.statement)&&text(e.kind)&&text(e.reason))
}
export function saveRelationshipSnapshot(index,graph,storage=storageDefault()){
 if(!storage||!index||!validGraph(graph,index))return false
 try{const raw=JSON.stringify({schemaVersion:1,indexedAt:index.indexedAt,repositoryName:index.repositoryName,graph});if(new TextEncoder().encode(raw).length>MAX_BYTES)return false;storage.setItem(REPOSITORY_RELATIONSHIP_KEY,raw);return true}catch{return false}
}
export function loadRelationshipSnapshot(index,storage=storageDefault()){
 if(!storage||!index)return null
 try{const raw=storage.getItem(REPOSITORY_RELATIONSHIP_KEY);if(!raw||new TextEncoder().encode(raw).length>MAX_BYTES)return null;const snapshot=JSON.parse(raw);return snapshot.schemaVersion===1&&snapshot.indexedAt===index.indexedAt&&snapshot.repositoryName===index.repositoryName&&validGraph(snapshot.graph,index)?snapshot.graph:null}catch{return null}
}
export function clearRelationshipSnapshot(storage=storageDefault()){
 try{if(!storage)return false;storage.removeItem(REPOSITORY_RELATIONSHIP_KEY);return true}catch{return false}
}
