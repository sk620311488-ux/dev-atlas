import { languageForPath } from './languages/adapters.mjs'
export const GITHUB_IMPORT_MAX_FILES = 5000
export const GITHUB_IMPORT_MAX_SOURCE_BYTES = 100 * 1024 * 1024
export const GITHUB_IMPORT_MAX_SOURCE_FILE_BYTES = 2 * 1024 * 1024
const MANIFESTS = new Set(['pubspec.yaml','requirements.txt','pyproject.toml','pipfile','setup.py','setup.cfg','package.json','go.mod','cargo.toml','pom.xml','build.gradle','build.gradle.kts'])
const SUPPORTED_LANGUAGES = ['Dart', 'Python', 'JavaScript', 'TypeScript', 'Java', 'Go', 'Rust']
const IGNORED = new Set(['.git','.dart_tool','.idea','.pytest_cache','.mypy_cache','.tox','.venv','.next','.gradle','__pycache__','build','coverage','dist','node_modules','pods','target','venv','vendor'])

export function parseGitHubRepositoryUrl(value) {
  try {
    const url = new URL(String(value ?? '').trim())
    if (url.hostname !== 'github.com') return null
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts.length < 2) return null
    const owner = parts[0], repository = parts[1].replace(/\.git$/i, '')
    if (!/^[A-Za-z0-9-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repository)) return null
    const branchMarker = parts.indexOf('tree')
    const branch = branchMarker >= 0 ? parts.slice(branchMarker + 1).join('/') : ''
    return { owner, repository, fullName: owner + '/' + repository, branch }
  } catch { return null }
}

function isIgnored(path) {
  return path.split('/').some((part) => IGNORED.has(part.toLowerCase()))
}
function isSupported(path) {
  const name = path.split('/').at(-1).toLowerCase()
  return Boolean(languageForPath(path)) || MANIFESTS.has(name)
}
function makeBrowserFile(path, content) {
  const file = new File([content], path.split('/').at(-1), { type: 'text/plain', lastModified: Date.now() })
  Object.defineProperty(file, 'relativePath', { value: path, enumerable: true })
  return file
}

/** Imports public GitHub source/manifests only. No token, credential, or source upload is used. */
export async function importPublicGitHubRepository(input, options = {}) {
  const parsed = parseGitHubRepositoryUrl(input)
  if (!parsed) throw new Error('Enter a valid public GitHub repository URL, such as https://github.com/owner/repository.')
  const fetcher = options.fetcher ?? globalThis.fetch
  if (typeof fetcher !== 'function') throw new Error('Fetch is unavailable in this browser.')
  const headers = { Accept: 'application/vnd.github+json' }
  const metaResponse = await fetcher('https://api.github.com/repos/' + parsed.fullName, { headers })
  if (!metaResponse.ok) {
    if (metaResponse.status === 404) throw new Error('Repository not found or not public. Check the owner/repository URL.')
    if (metaResponse.status === 403 || metaResponse.status === 429) throw new Error('GitHub API rate limit reached (HTTP ' + metaResponse.status + '). Wait before retrying, or import the repository using Choose folder. No files were changed.')
    throw new Error('GitHub repository lookup failed (HTTP ' + metaResponse.status + '). Please retry.')
  }
  const metadata = await metaResponse.json()
  const requestedBranch = options.branch?.trim() || parsed.branch
  const branch = requestedBranch || metadata.default_branch
  const treeUrl = 'https://api.github.com/repos/' + parsed.fullName + '/git/trees/' + encodeURIComponent(branch) + '?recursive=1'
  const treeResponse = await fetcher(treeUrl, { headers })
  if (!treeResponse.ok) {
    if (treeResponse.status === 403 || treeResponse.status === 429) {
      const reset = Number(treeResponse.headers?.get?.('x-ratelimit-reset'))
      const retryAt = Number.isFinite(reset) && reset > 0 ? ' Retry after ' + new Date(reset * 1000).toLocaleTimeString() + '.' : ' Wait before retrying.'
      throw new Error('GitHub API rate limit reached while reading branch "' + branch + '" (HTTP ' + treeResponse.status + ').' + retryAt + ' You can also use Choose folder.')
    }
    if (treeResponse.status === 404) throw new Error('Branch "' + branch + '" was not found (HTTP 404). Leave the branch blank to use the detected default branch: ' + metadata.default_branch + '.')
    throw new Error('Could not read branch "' + branch + '" (HTTP ' + treeResponse.status + '). Leave the branch blank to use the repository default, or check the branch name and public access.')
  }
  const tree = await treeResponse.json()
  if (tree.truncated) throw new Error('GitHub truncated this repository tree. Import a smaller repository or use the local folder picker.')
  const candidates = (tree.tree ?? []).filter((entry) => entry.type === 'blob' && isSupported(entry.path) && !isIgnored(entry.path)).slice(0, GITHUB_IMPORT_MAX_FILES)
  if (!candidates.length) throw new Error('No supported source files or dependency manifests were found. Browser import supports ' + SUPPORTED_LANGUAGES.join(', ') + '. Check that the selected branch contains source files with supported extensions.');
  const selected = []
  let totalSourceBytes = 0
  let skipped = 0
  for (let offset = 0; offset < candidates.length; offset += 4) {
    const batch = candidates.slice(offset, offset + 4)
    const results = await Promise.all(batch.map(async (entry) => {
      try {
        const response = await fetcher('https://raw.githubusercontent.com/' + parsed.fullName + '/' + encodeURIComponent(branch).replace(/%2F/gi, '/') + '/' + entry.path.split('/').map(encodeURIComponent).join('/'))
        if (!response.ok) return null
        const content = await response.text()
        const isSource = Boolean(languageForPath(entry.path))
        if (isSource) {
          const bytes = new TextEncoder().encode(content).length
          if (bytes > GITHUB_IMPORT_MAX_SOURCE_FILE_BYTES || totalSourceBytes + bytes > GITHUB_IMPORT_MAX_SOURCE_BYTES) return null
          totalSourceBytes += bytes
        }
        return makeBrowserFile(entry.path, content)
      } catch { return null }
    }))
    for (const file of results) file ? selected.push(file) : skipped += 1
  }
  if (!selected.length) throw new Error('Files could not be downloaded. Check GitHub access and try again.')
  return { files: selected, repository: parsed.fullName, branch, defaultBranch: metadata.default_branch, skipped, candidateCount: candidates.length, truncated: (tree.tree ?? []).filter((entry) => entry.type === 'blob' && isSupported(entry.path) && !isIgnored(entry.path)).length > GITHUB_IMPORT_MAX_FILES }
}
