import test from 'node:test'
import assert from 'node:assert/strict'
import {focusedArchitecturePath} from './focusedArchitecturePath.mjs'
test('focused architecture graph shows real adjacent edges without cycles or dangling nodes',()=>{
 const graph={nodes:['a','b','c','d'].map(id=>({id})),edges:[{from:'a',to:'b'},{from:'b',to:'c'},{from:'c',to:'a'},{from:'c',to:'missing'},{from:'c',to:'d'}]}
 const path=focusedArchitecturePath(graph,'b')
 assert.equal(path.nodes.length,new Set(path.nodes.map(n=>n.id)).size)
 assert.equal(path.nodes.length,path.edges.length+1)
 for(const [i,e] of path.edges.entries()){assert.equal(path.nodes[i].id,e.from);assert.equal(path.nodes[i+1].id,e.to);assert.ok(graph.edges.includes(e))}
 assert.equal(focusedArchitecturePath(graph,'missing').nodes.length,0)
 assert.ok(focusedArchitecturePath(graph,'b',1).edges.length<=1)
})
