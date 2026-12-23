import test from 'node:test'
import assert from 'node:assert/strict'
import {classifyRepositoryLayers} from '../src/lib/intelligence/repositoryLayers.mjs'
const graph=(paths,nodes=[])=>({files:paths.map(path=>({path})),nodes})
test('classifies explicit frontend, backend, dual and unknown evidence',()=>{
 const result=classifyRepositoryLayers(graph(['frontend/App.tsx','server/routes.ts','client/server/requests.ts','shared/utils.ts','src/service.ts'],[{path:'src/service.ts',type:'backend-service'},{path:'client/server/requests.ts',type:'api-client-call'}]))
 assert.equal(result.kind,'full-stack');assert.equal(result.frontendCount,2);assert.equal(result.backendCount,3);assert.equal(result.unclassifiedCount,1);assert.equal(result.byPath.get('client/server/requests.ts'),'both')
})
test('does not promote a generic API client call to frontend or imply a deployed backend',()=>{
 const result=classifyRepositoryLayers(graph(['worker.ts'],[{path:'worker.ts',type:'api-client-call'},{path:'worker.ts',type:'database-client-call'}]))
 assert.equal(result.kind,'undetermined');assert.equal(result.databaseSignals,1)
 assert.equal(classifyRepositoryLayers(graph(['lib/screens/home.dart'])).kind,'frontend')
 assert.equal(classifyRepositoryLayers(graph(['db/schema.sql'])).kind,'backend')
})
