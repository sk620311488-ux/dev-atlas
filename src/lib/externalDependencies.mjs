const MANIFESTS = new Set(['pubspec.yaml','requirements.txt','pyproject.toml','pipfile','setup.py','setup.cfg'])
function clean(value) { return String(value ?? '').trim().replace(/^['"]|['"]$/g, '') }
function add(result, seen, name, version, ecosystem, source) {
  const normalized = clean(name)
  if (!normalized || normalized.startsWith('#') || normalized.startsWith('[')) return
  const key = ecosystem + ':' + normalized.toLowerCase()
  if (seen.has(key)) return
  seen.add(key)
  result.push({ id: key, name: normalized, version: clean(version) || 'unspecified', ecosystem, source, status: 'declared' })
}
function parseRequirements(content, result, seen, source, ecosystem = 'python') {
  for (const line of String(content).split(/\r?\n/)) {
    const value = line.trim()
    if (!value || value.startsWith('#') || value.startsWith('-')) continue
    const match = value.match(/^([A-Za-z0-9_.-]+)\s*(?:\[.*?\])?\s*(===|==|~=|>=|<=|>|<)?\s*([^;\s#]+)?/)
    if (match) add(result, seen, match[1], (match[2] ?? '') + (match[3] ?? ''), ecosystem, source)
  }
}
export function parseExternalDependencies(manifests) {
  const dependencies = [], seen = new Set()
  for (const file of Array.from(manifests ?? [])) {
    const name = String(file.name ?? file.path?.split('/').at(-1) ?? '').toLowerCase()
    const content = String(file.content ?? '')
    if (!MANIFESTS.has(name)) continue
    if (name === 'requirements.txt' || name === 'pipfile') {
      parseRequirements(content, dependencies, seen, file.path ?? name)
    } else if (name === 'pubspec.yaml') {
      let section = ''
      for (const line of content.split(/\r?\n/)) {
        const header = line.match(/^([A-Za-z_][\w-]*):\s*$/)
        if (header) { section = header[1]; continue }
        if (['dependencies','dev_dependencies','dependency_overrides'].includes(section)) {
          const item = line.match(/^\s{2}([A-Za-z0-9_]+):\s*(.*?)\s*$/)
          if (item) add(dependencies, seen, item[1], item[2].replace(/^\^/, '^'), 'dart', file.path ?? name)
        }
      }
    } else if (name === 'pyproject.toml') {
      let section = ''
      for (const line of content.split(/\r?\n/)) {
        const header = line.match(/^\s*\[([^\]]+)\]/)
        if (header) { section = header[1].toLowerCase(); continue }
        if (/dependencies|optional-dependencies/.test(section) || /^\s*dependencies\s*=/.test(line)) {
          const quoted = line.match(/["']([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*(===|==|~=|>=|<=|>|<)?\s*([^"']*)["']/)
          if (quoted) add(dependencies, seen, quoted[1], (quoted[2] ?? '') + (quoted[3] ?? ''), 'python', file.path ?? name)
        }
      }
    } else if (name === 'setup.cfg') {
      let inInstall = false
      for (const line of content.split(/\r?\n/)) {
        if (/^\s*\[/.test(line)) inInstall = /^\s*\[options\]\s*$/i.test(line)
        else if (inInstall && /^\s+/.test(line)) parseRequirements(line.trim(), dependencies, seen, file.path ?? name)
      }
    } else if (name === 'setup.py') {
      for (const match of content.matchAll(/['"]([A-Za-z0-9_.-]+)\s*(===|==|~=|>=|<=|>|<)?\s*([^'"]*)['"]/g)) {
        add(dependencies, seen, match[1], (match[2] ?? '') + (match[3] ?? ''), 'python', file.path ?? name)
      }
    }
  }
  dependencies.sort((a, b) => a.ecosystem.localeCompare(b.ecosystem) || a.name.localeCompare(b.name))
  return { dependencies, summary: { total: dependencies.length, dart: dependencies.filter((item) => item.ecosystem === 'dart').length, python: dependencies.filter((item) => item.ecosystem === 'python').length } }
}


export const EXTERNAL_DEPENDENCIES_KEY = 'dev-atlas.external-dependencies.v1'
function defaultStorage() { try { return globalThis.localStorage ?? null } catch { return null } }
function validDependency(item) {
  return item && typeof item.id === 'string' && typeof item.name === 'string' &&
    typeof item.version === 'string' && ['dart', 'python'].includes(item.ecosystem) &&
    typeof item.source === 'string' && item.status === 'declared'
}
export function saveExternalDependencies(dependencies, storage = defaultStorage()) {
  if (!Array.isArray(dependencies) || !dependencies.every(validDependency) || !storage) return false
  try { storage.setItem(EXTERNAL_DEPENDENCIES_KEY, JSON.stringify({ schemaVersion: 1, dependencies })); return true } catch { return false }
}
export function loadExternalDependencies(storage = defaultStorage()) {
  if (!storage) return []
  try {
    const raw = storage.getItem(EXTERNAL_DEPENDENCIES_KEY)
    if (!raw) return []
    const value = JSON.parse(raw)
    return value?.schemaVersion === 1 && Array.isArray(value.dependencies) && value.dependencies.every(validDependency) ? value.dependencies : []
  } catch { return [] }
}
export function clearExternalDependencies(storage = defaultStorage()) {
  if (!storage) return false
  try { storage.removeItem(EXTERNAL_DEPENDENCIES_KEY); return true } catch { return false }
}
