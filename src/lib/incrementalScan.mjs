import { MAX_INDEXED_SYMBOLS } from './symbolIndex.mjs'

export const INCREMENTAL_SCAN_KEY = 'dev-atlas.incremental-scan.v1'

function isDescriptor(value) {
  return Boolean(
    value && typeof value.path === 'string' && value.path.length > 0 &&
    ['dart', 'python'].includes(value.language) &&
    Number.isFinite(value.size) && value.size >= 0 &&
    Number.isFinite(value.lastModified) && value.lastModified >= 0
  )
}

function isSymbol(value) {
  return Boolean(
    value && typeof value.id === 'string' && typeof value.name === 'string' &&
    typeof value.path === 'string' && Number.isInteger(value.line) && value.line > 0 &&
    ['dart', 'python'].includes(value.language) && typeof value.kind === 'string' &&
    typeof value.signature === 'string'
  )
}

function isValidCache(value) {
  return Boolean(
    value && typeof value === 'object' && value.schemaVersion === 1 &&
    typeof value.indexedAt === 'string' && Number.isFinite(Date.parse(value.indexedAt)) &&
    Array.isArray(value.files) &&
    Array.isArray(value.symbols) && value.symbols.length <= MAX_INDEXED_SYMBOLS &&
    value.symbols.every(isSymbol) &&
    value.summary && ['totalSymbols', 'classes', 'functions', 'methods', 'other', 'scannedFiles', 'skippedFiles', 'scannedBytes'].every((key) =>
      Number.isInteger(value.summary[key]) && value.summary[key] >= 0
    ) && typeof value.summary.truncated === 'boolean' &&
    value.files.every((file) =>
      isDescriptor(file) && Array.isArray(file.symbols) &&
      file.symbols.every((symbol) => isSymbol(symbol) && symbol.path === file.path)
    ) &&
    value.files.reduce((count, file) => count + file.symbols.length, 0) <= MAX_INDEXED_SYMBOLS
  )
}

function defaultStorage() {
  try { return globalThis.localStorage ?? null } catch { return null }
}

/**
 * Compares browser file metadata. This is intentionally a fast heuristic:
 * identical path, size and lastModified values are treated as unchanged.
 */
export function buildIncrementalScanPlan(previousCache, currentFiles, forceFull = false) {
  const previous = new Map((previousCache?.files ?? []).map((file) => [file.path, file]))
  const current = Array.from(currentFiles ?? []).filter(isDescriptor)
  const currentPaths = new Set(current.map((file) => file.path))
  const plan = { newFiles: [], changedFiles: [], unchangedFiles: [], deletedFiles: [] }

  for (const file of current) {
    const old = previous.get(file.path)
    if (forceFull || !old) {
      ;(old ? plan.changedFiles : plan.newFiles).push(file)
    } else if (
      old.language === file.language &&
      old.size === file.size &&
      old.lastModified === file.lastModified
    ) {
      plan.unchangedFiles.push(file)
    } else {
      plan.changedFiles.push(file)
    }
  }

  for (const file of previous.values()) {
    if (!currentPaths.has(file.path)) plan.deletedFiles.push(file)
  }

  return plan
}

/**
 * Combines cached symbols for unchanged files with freshly extracted symbols.
 * A changed file with no fresh entry is deliberately not allowed to keep stale symbols.
 */
export function mergeIncrementalSymbolCache(previousCache, plan, scannedFiles, indexedAt = new Date().toISOString()) {
  const scannedByPath = new Map(Array.from(scannedFiles ?? []).map((file) => [file.path, file]))
  const unchangedPaths = new Set(plan.unchangedFiles.map((file) => file.path))
  const changedPaths = new Set([...plan.newFiles, ...plan.changedFiles].map((file) => file.path))
  const nextFiles = []

  for (const file of previousCache?.files ?? []) {
    if (unchangedPaths.has(file.path)) nextFiles.push(file)
  }

  for (const descriptor of [...plan.newFiles, ...plan.changedFiles]) {
    const scanned = scannedByPath.get(descriptor.path)
    if (!scanned) continue
    nextFiles.push({
      ...descriptor,
      symbols: Array.from(scanned.symbols ?? []).filter((symbol) => isSymbol(symbol) && symbol.path === descriptor.path),
    })
  }

  const activeFiles = nextFiles.filter((file) => unchangedPaths.has(file.path) || changedPaths.has(file.path))
  activeFiles.sort((a, b) => a.path.localeCompare(b.path))
  let remaining = MAX_INDEXED_SYMBOLS
  const boundedFiles = activeFiles.map((file) => {
    const symbols = file.symbols.slice(0, remaining)
    remaining -= symbols.length
    return { ...file, symbols }
  })
  const symbols = boundedFiles.flatMap((file) => file.symbols)
  const classes = symbols.filter((item) => item.kind === 'class').length
  const functions = symbols.filter((item) => item.kind === 'function').length
  const methods = symbols.filter((item) => item.kind === 'method').length
  const summary = {
    totalSymbols: symbols.length,
    classes,
    functions,
    methods,
    other: symbols.length - classes - functions - methods,
    scannedFiles: scannedByPath.size,
    skippedFiles: 0,
    scannedBytes: [...scannedByPath.values()].reduce((total, file) => total + file.size, 0),
    truncated: activeFiles.reduce((total, file) => total + file.symbols.length, 0) > MAX_INDEXED_SYMBOLS,
  }

  return { schemaVersion: 1, indexedAt, files: boundedFiles, symbols, summary }
}

export function saveIncrementalScanCache(cache, storage = defaultStorage()) {
  if (!isValidCache(cache) || !storage) return false
  try {
    storage.setItem(INCREMENTAL_SCAN_KEY, JSON.stringify(cache))
    return true
  } catch { return false }
}

export function loadIncrementalScanCache(storage = defaultStorage()) {
  if (!storage) return null
  try {
    const raw = storage.getItem(INCREMENTAL_SCAN_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return isValidCache(parsed) ? parsed : null
  } catch { return null }
}

export function clearIncrementalScanCache(storage = defaultStorage()) {
  if (!storage) return false
  try { storage.removeItem(INCREMENTAL_SCAN_KEY); return true } catch { return false }
}
