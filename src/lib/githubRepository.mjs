export const GITHUB_IMPORT_MAX_FILES = 5000
export const GITHUB_IMPORT_MAX_SOURCE_BYTES = 20 * 1024 * 1024
const SUPPORTED = /\.(dart|py)$/i
const MANIFESTS = new Set(['pubspec.yaml','requirements.txt','pyproject.toml','pipfile','setup.py','setup.cfg'])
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
  return SUPPORTED.test(path) || MANIFESTS.has(name)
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
  if (!metaResponse.ok) throw new Error(metaResponse.status === 404 ? 'Repository not found or not public.' : 'GitHub repository lookup failed (' + metaResponse.status + ').')
  const metadata = await metaResponse.json()
  const branch = options.branch?.trim() || parsed.branch || metadata.default_branch
  const treeUrl = 'https://api.github.com/repos/' + parsed.fullName + '/git/trees/' + encodeURIComponent(branch).replace(/%2F/gi, '/') + '?recursive=1'
  const treeResponse = await fetcher(treeUrl, { headers })
  if (!treeResponse.ok) throw new Error('Could not read branch "' + branch + '" (' + treeResponse.status + '). Check the branch name and public access.')
  const tree = await treeResponse.json()
  if (tree.truncated) throw new Error('GitHub truncated this repository tree. Import a smaller repository or use the local folder picker.')
  const candidates = (tree.tree ?? []).filter((entry) => entry.type === 'blob' && isSupported(entry.path) && !isIgnored(entry.path)).slice(0, GITHUB_IMPORT_MAX_FILES)
  if (!candidates.length) throw new Error('No supported Dart/Python source files or dependency manifests were found.')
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
        const isSource = /\.(dart|py)$/i.test(entry.path)
        if (isSource) {
          const bytes = new TextEncoder().encode(content).length
          if (bytes > 1024 * 1024 || totalSourceBytes + bytes > GITHUB_IMPORT_MAX_SOURCE_BYTES) return null
          totalSourceBytes += bytes
        }
        return makeBrowserFile(parsed.repository + '/' + entry.path, content)
      } catch { return null }
    }))
    for (const file of results) file ? selected.push(file) : skipped += 1
  }
  if (!selected.length) throw new Error('Files could not be downloaded. Check GitHub access and try again.')
  return { files: selected, repository: parsed.fullName, branch, defaultBranch: metadata.default_branch, skipped, candidateCount: candidates.length, truncated: (tree.tree ?? []).filter((entry) => entry.type === 'blob' && isSupported(entry.path) && !isIgnored(entry.path)).length > GITHUB_IMPORT_MAX_FILES }
}
