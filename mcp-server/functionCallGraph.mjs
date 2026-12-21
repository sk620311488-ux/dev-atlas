const CONTROL = new Set([
  'if','for','while','switch','catch','return','throw','new','typeof','sizeof','delete',
  'class','function','def','fn','func','go','defer','select','match','loop','assert',
  'print','len','range','str','int','float','list','dict','set','tuple','super','self',
  'this','Some','Ok','Err','unwrap','expect',
])
const CALL = /\b([A-Za-z_$][\w$]*)\s*\(/g
const MEMBER_CALL = /(?:\.|->|::)\s*([A-Za-z_$][\w$]*)\s*\(/g

function lineNumber(source, offset) {
  return source.slice(0, offset).split(/\r?\n/).length
}

function indentation(line) {
  return line.match(/^\s*/)?.[0].replace(/\t/g, '  ').length ?? 0
}

function bodyFor(source, symbol, language, nextSymbolLine) {
  const lines = source.split(/\r?\n/)
  const start = Math.max(0, symbol.line - 1)
  if (language === 'python') {
    const baseIndent = indentation(lines[start] ?? '')
    let end = lines.length
    for (let i = start + 1; i < lines.length; i += 1) {
      if (!lines[i].trim() || lines[i].trimStart().startsWith('#')) continue
      if (indentation(lines[i]) <= baseIndent) { end = i; break }
    }
    const startOffset = lines.slice(0, start).join('\n').length + (start ? 1 : 0)
    return { source: lines.slice(start, end).join('\n'), offset: startOffset }
  }

  const end = nextSymbolLine ? Math.max(start + 1, nextSymbolLine - 1) : lines.length
  const declaration = lines.slice(start, Math.min(end, start + 8)).join('\n')
  const opening = declaration.indexOf('{')
  const startOffset = lines.slice(0, start).join('\n').length + (start ? 1 : 0)
  if (opening >= 0) {
    const absoluteOpen = startOffset + opening
    let depth = 0, quote = '', escaped = false, end = source.length
    for (let i = absoluteOpen; i < source.length; i += 1) {
      const char = source[i]
      if (quote) {
        if (escaped) escaped = false
        else if (char === '\\') escaped = true
        else if (char === quote) quote = ''
        continue
      }
      if (char === '"' || char === "'" || char === '\`') { quote = char; continue }
      if (char === '{') depth += 1
      if (char === '}') {
        depth -= 1
        if (depth === 0) { end = i + 1; break }
      }
    }
    return { source: source.slice(startOffset, end), offset: startOffset }
  }

  return { source: lines.slice(start, Math.min(end, start + 40)).join('\n'), offset: startOffset }
}

function callsInBody(body, baseLine) {
  const calls = []
  for (const match of body.matchAll(CALL)) {
    const name = match[1]
    if (CONTROL.has(name)) continue
    const before = body.slice(Math.max(0, match.index - 24), match.index)
    if (/\b(?:function|def|fn|func|class|interface|struct|enum|trait)\s+$/.test(before) || /(?:\.|->|::)\s*$/.test(before)) continue
    calls.push({ name, line: baseLine + lineNumber(body, match.index) - 1, callKind: 'direct' })
  }
  for (const match of body.matchAll(MEMBER_CALL)) {
    const name = match[1]
    if (CONTROL.has(name)) continue
    calls.push({ name, line: baseLine + lineNumber(body, match.index) - 1, callKind: 'member' })
  }
  const unique = new Map()
  for (const call of calls) unique.set([call.line, call.name, call.callKind].join(':'), call)
  return [...unique.values()]
}

export function buildFunctionCallGraph(sourceFiles, symbols) {
  const filesByPath = new Map(sourceFiles.map((file) => [file.path, file]))
  const functionSymbols = symbols.filter((item) => ['function', 'method'].includes(item.kind))
  const byName = new Map()
  for (const item of functionSymbols) {
    const list = byName.get(item.name) ?? []
    list.push(item)
    byName.set(item.name, list)
  }

  const symbolsByFile = new Map()
  for (const item of functionSymbols) {
    const list = symbolsByFile.get(item.path) ?? []
    list.push(item)
    symbolsByFile.set(item.path, list)
  }
  const nextSymbolLineById = new Map()
  for (const list of symbolsByFile.values()) {
    list.sort((a, b) => a.line - b.line)
    for (let i = 0; i < list.length - 1; i += 1) nextSymbolLineById.set(list[i].id, list[i + 1].line)
  }

  const nodes = functionSymbols.map((item) => ({
    id: item.id, name: item.name, kind: item.kind, language: item.language,
    path: item.path, line: item.line, signature: item.signature,
  }))
  const edges = []
  const unresolved = []

  for (const caller of functionSymbols) {
    const file = filesByPath.get(caller.path)
    if (!file) continue
    const body = bodyFor(file.content, caller, caller.language, nextSymbolLineById.get(caller.id))
    for (const call of callsInBody(body.source, caller.line)) {
      // Java/Dart-style method declarations can look like calls on their declaration line.
      if (call.name === caller.name && call.line === caller.line) continue
      const candidates = byName.get(call.name) ?? []
      if (candidates.length === 1) {
        const target = candidates[0]
        edges.push({
          id: [caller.id, target.id, call.line].join('->'),
          from: caller.id, to: target.id,
          relation: call.callKind === 'member' ? 'method-call-candidate' : 'function-call',
          status: 'unique-name-candidate',
          evidence: { path: caller.path, line: call.line, expression: call.name },
        })
      } else {
        unresolved.push({
          from: caller.id, name: call.name, line: call.line,
          reason: candidates.length > 1 ? 'ambiguous-symbol-name' : 'no-indexed-target',
          candidates: candidates.map((candidate) => candidate.id),
        })
      }
    }
  }

  return {
    nodes, edges, unresolved,
    summary: { functions: nodes.length, relationships: edges.length, unresolvedCalls: unresolved.length },
    limitations: [
      'Call extraction is heuristic and does not use compiler ASTs or runtime tracing.',
      'A unique matching symbol name is a static candidate, not proof of runtime dispatch; member calls are explicitly labelled as candidates.',
      'Dynamic dispatch, reflection, callbacks, aliases, decorators, macros, function pointers, overloads, and generated code may be missed or ambiguous.',
      'Only calls with one indexed target by name are emitted as edges; ambiguous names and calls without an indexed target are returned as unresolved.',
    ],
  }
}

export function analyzeFunctionImpact(graph, symbolId, maxDepth = 20) {
  const node = graph.nodes.find((item) => item.id === symbolId || item.name === symbolId)
  if (!node) throw new Error('Function or method was not found. Use search_code to find its exact symbol ID.')
  const reverse = new Map()
  for (const edge of graph.edges) {
    const list = reverse.get(edge.to) ?? []
    list.push(edge)
    reverse.set(edge.to, list)
  }
  const visited = new Set([node.id])
  const queue = (reverse.get(node.id) ?? []).map((edge) => ({ id: edge.from, depth: 1, edge }))
  const affected = []
  const cap = Math.min(Math.max(Number(maxDepth) || 20, 1), 50)
  let cursor = 0
  while (cursor < queue.length) {
    const current = queue[cursor++]
    if (visited.has(current.id) || current.depth > cap) continue
    visited.add(current.id)
    const caller = graph.nodes.find((item) => item.id === current.id)
    if (caller) affected.push({ ...caller, depth: current.depth, evidence: current.edge.evidence })
    for (const edge of reverse.get(current.id) ?? []) queue.push({ id: edge.from, depth: current.depth + 1, edge })
  }
  return {
    target: node,
    directCallers: affected.filter((item) => item.depth === 1),
    transitiveCallers: affected.filter((item) => item.depth > 1),
    note: 'Potential function-level impact from indexed call candidates; not a guarantee of runtime breakage.',
  }
}
