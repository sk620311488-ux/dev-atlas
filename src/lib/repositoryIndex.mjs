export const REPOSITORY_INDEX_KEY = 'dev-atlas.repository-index.v1'
export const MAX_INDEXED_FILES = 5000

const SOURCE_EXTENSIONS = new Map([
  ['.dart', 'dart'], ['.py', 'python'],
  ['.js', 'javascript'], ['.jsx', 'javascript'], ['.mjs', 'javascript'], ['.cjs', 'javascript'],
  ['.ts', 'typescript'], ['.tsx', 'typescript'], ['.java', 'java'], ['.go', 'go'], ['.rs', 'rust'],
])
const MANIFEST_NAMES = new Set([
  'pubspec.yaml',
  'requirements.txt',
  'pyproject.toml',
  'pipfile',
  'setup.py',
  'setup.cfg', 'package.json', 'go.mod', 'cargo.toml', 'pom.xml', 'build.gradle', 'build.gradle.kts',
])
const IGNORED_DIRECTORIES = new Set([
  '.git', '.dart_tool', '.idea', '.pytest_cache', '.mypy_cache', '.tox',
  '.venv', '.next', '.gradle', '__pycache__', 'build', 'coverage',
  'dist', 'node_modules', 'pods', 'target', 'venv', 'vendor',
])

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function normalisePath(value) {
  const rawPath = String(value ?? '').replace(/\\/g, '/')
  if (!rawPath || rawPath.startsWith('/') || /^[a-z]:\//i.test(rawPath)) return null
  const parts = rawPath.split('/').filter((part) => part && part !== '.')
  if (!parts.length || parts.some((part) => part === '..')) return null
  return parts.join('/')
}

function isIgnoredPath(path) {
  return path.split('/').slice(0, -1).some((part) => IGNORED_DIRECTORIES.has(part.toLowerCase()))
}

function extensionOf(name) {
  const index = name.lastIndexOf('.')
  return index > 0 ? name.slice(index).toLowerCase() : ''
}

function isValidIndex(value) {
  return Boolean(
    value && typeof value === 'object' &&
    value.schemaVersion === 1 &&
    typeof value.repositoryName === 'string' && value.repositoryName.trim().length > 0 &&
    typeof value.indexedAt === 'string' && Number.isFinite(Date.parse(value.indexedAt)) &&
    ['flutter', 'dart', 'python', 'javascript', 'typescript', 'java', 'go', 'rust', 'mixed', 'unknown'].includes(value.projectType) &&
    Array.isArray(value.files) &&
    value.files.length <= MAX_INDEXED_FILES &&
    value.files.every((file) =>
      file && typeof file.path === 'string' && file.path.length > 0 &&
      typeof file.name === 'string' && typeof file.extension === 'string' &&
      (['dart', 'python', 'javascript', 'typescript', 'java', 'go', 'rust', 'config'].includes(file.language)) &&
      (file.kind === 'source' || file.kind === 'manifest') &&
      Number.isFinite(file.size) && file.size >= 0
    ) &&
    value.summary && typeof value.summary === 'object' &&
    ['totalFiles', 'dartFiles', 'pythonFiles', 'manifestFiles', 'ignoredCount'].every((key) =>
      Number.isInteger(value.summary[key]) && value.summary[key] >= 0
    ) && (value.summary.otherSourceFiles === undefined || (Number.isInteger(value.summary.otherSourceFiles) && value.summary.otherSourceFiles >= 0)) && typeof value.summary.truncated === 'boolean'
  )
}

/**
 * Builds a metadata-only index. File contents are never read or uploaded.
 * Accepts browser File objects or plain metadata records for deterministic tests.
 */
export function buildRepositoryIndex(inputFiles, indexedAt = new Date().toISOString()) {
  const files = []
  const seen = new Set()
  let ignoredCount = 0
  let truncated = false
  let repositoryName = ''

  for (const file of Array.from(inputFiles ?? [])) {
    const path = normalisePath(file.webkitRelativePath || file.relativePath || file.name)
    if (!path || isIgnoredPath(path)) {
      ignoredCount += 1
      continue
    }

    const parts = path.split('/')
    if (!repositoryName && parts.length > 1) repositoryName = parts[0]
    const name = parts.at(-1)
    const extension = extensionOf(name)
    const isManifest = MANIFEST_NAMES.has(name.toLowerCase())
    const sourceLanguage = isManifest ? null : SOURCE_EXTENSIONS.get(extension)

    if (!sourceLanguage && !isManifest) {
      ignoredCount += 1
      continue
    }
    if (seen.has(path)) {
      ignoredCount += 1
      continue
    }
    if (files.length >= MAX_INDEXED_FILES) {
      truncated = true
      break
    }

    seen.add(path)
    files.push({
      path,
      name,
      extension,
      language: sourceLanguage ?? 'config',
      kind: sourceLanguage ? 'source' : 'manifest',
      size: Number.isFinite(file.size) && file.size >= 0 ? file.size : 0,
    })
  }

  files.sort((a, b) => a.path.localeCompare(b.path))
  const dartFiles = files.filter((file) => file.language === 'dart').length
  const pythonFiles = files.filter((file) => file.language === 'python').length
  const otherSourceFiles = files.filter((file) => file.kind === 'source' && !['dart', 'python'].includes(file.language)).length
  const manifestFiles = files.filter((file) => file.kind === 'manifest').length
  const hasFlutterManifest = files.some((file) => file.name.toLowerCase() === 'pubspec.yaml')
  const hasPythonManifest = files.some((file) =>
    ['requirements.txt', 'pyproject.toml', 'pipfile', 'setup.py', 'setup.cfg'].includes(file.name.toLowerCase())
  )
  const hasDart = dartFiles > 0
  const hasPython = pythonFiles > 0 || hasPythonManifest
  const languages = [...new Set(files.filter((file) => file.kind === 'source').map((file) => file.language))]
  const projectType = (hasDart && hasPython) || languages.length > 1 ? 'mixed' : hasDart ? (hasFlutterManifest ? 'flutter' : 'dart') : hasPython ? 'python' : languages[0] ?? (files.some((file) => file.name.toLowerCase() === 'package.json') ? 'javascript' : files.some((file) => file.name.toLowerCase() === 'go.mod') ? 'go' : files.some((file) => file.name.toLowerCase() === 'cargo.toml') ? 'rust' : files.some((file) => ['pom.xml', 'build.gradle', 'build.gradle.kts'].includes(file.name.toLowerCase())) ? 'java' : 'unknown')

  return {
    schemaVersion: 1,
    repositoryName: repositoryName || 'Imported repository',
    indexedAt,
    projectType,
    files,
    summary: { totalFiles: files.length, dartFiles, pythonFiles, otherSourceFiles, manifestFiles, ignoredCount, truncated },
  }
}

export function saveRepositoryIndex(index, storage = getDefaultStorage()) {
  if (!isValidIndex(index) || !storage) return false
  try {
    storage.setItem(REPOSITORY_INDEX_KEY, JSON.stringify(index))
    return true
  } catch {
    return false
  }
}

export function loadRepositoryIndex(storage = getDefaultStorage()) {
  if (!storage) return null
  try {
    const raw = storage.getItem(REPOSITORY_INDEX_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!isValidIndex(parsed)) return null
    return { ...parsed, summary: { ...parsed.summary, otherSourceFiles: parsed.summary.otherSourceFiles ?? 0 } }
  } catch {
    return null
  }
}

export function clearRepositoryIndex(storage = getDefaultStorage()) {
  if (!storage) return false
  try {
    storage.removeItem(REPOSITORY_INDEX_KEY)
    return true
  } catch {
    return false
  }
}
