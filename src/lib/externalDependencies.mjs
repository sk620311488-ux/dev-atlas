const MANIFESTS = new Set(['pubspec.yaml','requirements.txt','pyproject.toml','pipfile','setup.py','setup.cfg','package.json','go.mod','cargo.toml','pom.xml','build.gradle','build.gradle.kts'])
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
    } else if (name === 'package.json') {
      try {
        const manifest = JSON.parse(content)
        for (const section of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
          for (const [packageName, version] of Object.entries(manifest[section] ?? {})) add(dependencies, seen, packageName, String(version), 'javascript', file.path ?? name)
        }
      } catch { /* malformed package manifests are ignored */ }
    } else if (name === 'go.mod') {
      let inRequire = false
      for (const line of content.split(/\r?\n/)) {
        if (/^\\s*require\\s*\\(/.test(line)) { inRequire = true; continue }
        if (inRequire && /^\\s*\\)/.test(line)) { inRequire = false; continue }
        const match = line.match(/^\\s*(?:require\\s+)?([^\\s]+)\\s+(v[0-9][^\\s]*)/)
        if (match && (inRequire || /^\\s*require\\s+/.test(line))) add(dependencies, seen, match[1], match[2], 'go', file.path ?? name)
      }
    } else if (name === 'cargo.toml') {
      let section = ''
      for (const line of content.split(/\r?\n/)) {
        const header = line.match(/^\\s*\\[([^\\]]+)\\]/)
        if (header) { section = header[1].toLowerCase(); continue }
        if (/^(dependencies|dev-dependencies|build-dependencies)(\\.|$)/.test(section)) {
          const item = line.match(/^\\s*([A-Za-z0-9_-]+)\\s*=\\s*(.+?)\\s*$/)
          if (item) {
            const version = item[2].match(/version\\s*=\\s*[\"']([^\"']+)/)?.[1] ?? item[2].replace(/^[\"']|[\"']$/g, '')
            add(dependencies, seen, item[1], version, 'rust', file.path ?? name)
          }
        }
      }
    } else if (name === 'pom.xml') {
      for (const block of content.matchAll(/<dependency\\b[^>]*>([\\s\\S]*?)<\\/dependency>/g)) {
        const group = block[1].match(/<groupId>\\s*([^<]+)\\s*<\\/groupId>/)?.[1]
        const artifact = block[1].match(/<artifactId>\\s*([^<]+)\\s*<\\/artifactId>/)?.[1]
        const version = block[1].match(/<version>\\s*([^<]+)\\s*<\\/version>/)?.[1]
        if (artifact) add(dependencies, seen, group ? group + ':' + artifact : artifact, version, 'java', file.path ?? name)
      }
    } else if (name === 'build.gradle' || name === 'build.gradle.kts') {
      for (const match of content.matchAll(/(?:implementation|api|compileOnly|runtimeOnly|testImplementation)\\s*[( ]\\s*[\"']([^:\"']+):([^:\"']+):([^\"']+)[\"']/g)) add(dependencies, seen, match[1] + ':' + match[2], match[3], 'java', file.path ?? name)
    } else if (name === 'setup.py') {
      for (const match of content.matchAll(/['"]([A-Za-z0-9_.-]+)\s*(===|==|~=|>=|<=|>|<)?\s*([^'"]*)['"]/g)) {
        add(dependencies, seen, match[1], (match[2] ?? '') + (match[3] ?? ''), 'python', file.path ?? name)
      }
    }
  }
  dependencies.sort((a, b) => a.ecosystem.localeCompare(b.ecosystem) || a.name.localeCompare(b.name))
  return { dependencies, summary: Object.fromEntries(['total', 'dart', 'python', 'javascript', 'go', 'rust', 'java'].map((ecosystem) => [ecosystem, ecosystem === 'total' ? dependencies.length : dependencies.filter((item) => item.ecosystem === ecosystem).length])) }
}


export const EXTERNAL_DEPENDENCIES_KEY = 'dev-atlas.external-dependencies.v1'
function defaultStorage() { try { return globalThis.localStorage ?? null } catch { return null } }
function validDependency(item) {
  return item && typeof item.id === 'string' && typeof item.name === 'string' &&
    typeof item.version === 'string' && ['dart', 'python', 'javascript', 'go', 'rust', 'java'].includes(item.ecosystem) &&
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
