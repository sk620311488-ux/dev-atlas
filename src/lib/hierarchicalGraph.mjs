function modulePath(path) {
  const parts = String(path).replace(/\\/g, '/').split('/').filter(Boolean)
  if (parts.length <= 1) return 'root'
  const roots = new Set(['lib','src','app','packages'])
  return roots.has(parts[0].toLowerCase()) && parts.length > 2 ? parts.slice(0, 2).join('/') : parts[0]
}
export function buildHierarchicalGraph(files, edges) {
  const modules = new Map()
  for (const file of Array.from(files ?? []).filter((item) => item.kind === 'source')) {
    const id = modulePath(file.path)
    if (!modules.has(id)) modules.set(id, { id, name: id === 'root' ? 'Root files' : id.split('/').at(-1), path: id, files: [] })
    modules.get(id).files.push(file)
  }
  const fileModule = new Map()
  for (const module of modules.values()) for (const file of module.files) fileModule.set(file.path, module.id)
  const moduleEdges = new Map()
  for (const edge of Array.from(edges ?? [])) {
    const fromModule = fileModule.get(edge.from), toModule = fileModule.get(edge.to)
    if (!fromModule || !toModule || fromModule === toModule) continue
    const id = fromModule + '->' + toModule
    if (!moduleEdges.has(id)) moduleEdges.set(id, { id, from: fromModule, to: toModule, count: 0, evidence: [] })
    const item = moduleEdges.get(id)
    item.count += 1
    if (item.evidence.length < 5) item.evidence.push({ from: edge.from, to: edge.to, line: edge.line })
  }
  return {
    modules: [...modules.values()].map((item) => ({ ...item, files: item.files.sort((a, b) => a.path.localeCompare(b.path)) })).sort((a, b) => a.path.localeCompare(b.path)),
    edges: [...moduleEdges.values()].sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to)),
    fileModule: Object.fromEntries(fileModule),
  }
}
