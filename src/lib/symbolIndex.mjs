export const REPOSITORY_SYMBOLS_KEY = 'dev-atlas.repository-symbols.v1'
export const MAX_SYMBOL_SOURCE_FILE_BYTES = 2 * 1024 * 1024
export const MAX_SYMBOL_SOURCE_TOTAL_BYTES = 100 * 1024 * 1024
export const MAX_INDEXED_SYMBOLS = 10000

const IDENTIFIER = '[A-Za-z_$][\\w$]*'

function indentation(line) {
  return line.match(/^\s*/)?.[0].replace(/\t/g, '  ').length ?? 0
}

function addSymbol(output, file, kind, name, line, signature, limit = MAX_INDEXED_SYMBOLS) {
  if (output.length >= limit) return
  output.push({
    id: `${file.path}:${line}:${kind}:${name}`,
    name,
    kind,
    language: file.language,
    path: file.path,
    line,
    signature: signature.trim().slice(0, 160),
  })
}

function extractPython(source, file, output, limit = MAX_INDEXED_SYMBOLS) {
  const classStack = []
  const functionStack = []
  const lines = source.split(/\r?\n/)
  for (let index = 0; index < lines.length && output.length < limit; index += 1) {
    const text = lines[index]
    if (!text.trim() || text.trimStart().startsWith('#')) continue
    const indent = indentation(text)
    while (classStack.length && indent <= classStack.at(-1).indent) classStack.pop()
    while (functionStack.length && indent <= functionStack.at(-1).indent) functionStack.pop()

    const classMatch = text.match(new RegExp(`^\\s*class\\s+(${IDENTIFIER})\\b`))
    if (classMatch) {
      addSymbol(output, file, 'class', classMatch[1], index + 1, text, limit)
      classStack.push({ name: classMatch[1], indent })
      continue
    }

    const functionMatch = text.match(new RegExp(`^\\s*(?:async\\s+)?def\\s+(${IDENTIFIER})\\s*\\(`))
    if (functionMatch) {
      addSymbol(output, file, classStack.length && functionStack.length === 0 ? 'method' : 'function', functionMatch[1], index + 1, text, limit)
      functionStack.push({ indent })
    }
  }
}

function extractDart(source, file, output, limit = MAX_INDEXED_SYMBOLS) {
  const lines = source.split(/\r?\n/)
  let braceDepth = 0
  for (let index = 0; index < lines.length && output.length < limit; index += 1) {
    const text = lines[index]
    const trimmed = text.trim()
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*')) {
      braceDepth += (text.match(/{/g) ?? []).length - (text.match(/}/g) ?? []).length
      continue
    }

    let match = text.match(new RegExp(`^\\s*(?:(?:abstract|base|final|interface|sealed)\\s+)?class\\s+(${IDENTIFIER})\\b`))
    if (match) addSymbol(output, file, 'class', match[1], index + 1, text, limit)
    else if ((match = text.match(new RegExp(`^\\s*enum\\s+(${IDENTIFIER})\\b`)))) addSymbol(output, file, 'enum', match[1], index + 1, text, limit)
    else if ((match = text.match(new RegExp(`^\\s*mixin\\s+(${IDENTIFIER})\\b`)))) addSymbol(output, file, 'mixin', match[1], index + 1, text, limit)
    else if ((match = text.match(new RegExp(`^\\s*typedef\\s+(${IDENTIFIER})\\b`)))) addSymbol(output, file, 'typedef', match[1], index + 1, text, limit)
    else if ((match = text.match(new RegExp(`^\\s*extension(?:\\s+(${IDENTIFIER}))?\\s+on\\s+`)))) addSymbol(output, file, 'extension', match[1] || 'unnamed extension', index + 1, text, limit)
    else if ((match = text.match(new RegExp(`^\\s*(?:static\\s+)?(?:get|set)\\s+(${IDENTIFIER})\\b`)))) addSymbol(output, file, 'accessor', match[1], index + 1, text, limit)
    else {
      const functionMatch = text.match(new RegExp(`^\\s*(?:(?:external|static|abstract|factory|const|late|final|covariant|augment)\\s+)*(?:[\\w$<>?,.\\[\\] ]+?)\\s+(${IDENTIFIER})\\s*\\([^;]*\\)\\s*(?:async\\s*)?(?:\\{|=>|$)`))
      if (functionMatch && !['if', 'for', 'while', 'switch', 'catch', 'return'].includes(functionMatch[1])) {
        addSymbol(output, file, braceDepth > 0 ? 'method' : 'function', functionMatch[1], index + 1, text, limit)
      }
    }
    braceDepth += (text.match(/{/g) ?? []).length - (text.match(/}/g) ?? []).length
  }
}

/**
 * Extracts declaration candidates from explicitly selected local source text.
 * This is a lightweight line-based recogniser, not a complete language parser.
 */
export function extractSymbolsFromSource(source, file, limit = MAX_INDEXED_SYMBOLS) {
  if (!file || !['dart', 'python'].includes(file.language) || typeof source !== 'string') return []
  if (new TextEncoder().encode(source).byteLength > MAX_SYMBOL_SOURCE_FILE_BYTES) return []
  const symbols = []
  if (file.language === 'python') extractPython(source, file, symbols, limit)
  else extractDart(source, file, symbols, limit)
  return symbols
}

export function buildSymbolIndex(sourceFiles, indexedAt = new Date().toISOString(), maxSymbols = MAX_INDEXED_SYMBOLS) {
  const symbols = []
  let skippedFiles = 0
  let scannedFiles = 0
  let scannedBytes = 0

  for (const file of Array.from(sourceFiles ?? [])) {
    if (!file || !['dart', 'python'].includes(file.language) || typeof file.content !== 'string') {
      skippedFiles += 1
      continue
    }
    const bytes = new TextEncoder().encode(file.content).byteLength
    if (bytes > MAX_SYMBOL_SOURCE_FILE_BYTES || scannedBytes + bytes > MAX_SYMBOL_SOURCE_TOTAL_BYTES) {
      skippedFiles += 1
      continue
    }
    scannedBytes += bytes
    scannedFiles += 1
    symbols.push(...extractSymbolsFromSource(file.content, file, Math.max(0, maxSymbols - symbols.length)))
    if (symbols.length >= maxSymbols) break
  }

  return {
    schemaVersion: 1,
    indexedAt,
    symbols: symbols.slice(0, maxSymbols),
    summary: {
      totalSymbols: Math.min(symbols.length, maxSymbols),
      classes: symbols.filter((item) => item.kind === 'class').length,
      functions: symbols.filter((item) => item.kind === 'function').length,
      methods: symbols.filter((item) => item.kind === 'method').length,
      other: symbols.filter((item) => !['class', 'function', 'method'].includes(item.kind)).length,
      scannedFiles,
      skippedFiles,
      scannedBytes,
      truncated: symbols.length >= maxSymbols,
    },
  }
}

function isValidSymbolIndex(value) {
  return Boolean(
    value && typeof value === 'object' && value.schemaVersion === 1 &&
    typeof value.indexedAt === 'string' && Number.isFinite(Date.parse(value.indexedAt)) &&
    Array.isArray(value.symbols) && value.symbols.length <= MAX_INDEXED_SYMBOLS &&
    value.symbols.every((item) =>
      item && typeof item.id === 'string' && typeof item.name === 'string' &&
      typeof item.path === 'string' && Number.isInteger(item.line) && item.line > 0 &&
      ['dart', 'python', 'javascript', 'typescript', 'java', 'go', 'rust'].includes(item.language) &&
      ['class', 'enum', 'mixin', 'typedef', 'extension', 'accessor', 'function', 'method', 'type', 'struct', 'trait', 'record'].includes(item.kind) &&
      typeof item.signature === 'string'
    ) &&
    value.summary && ['totalSymbols', 'classes', 'functions', 'methods', 'other', 'scannedFiles', 'skippedFiles', 'scannedBytes'].every((key) =>
      Number.isInteger(value.summary[key]) && value.summary[key] >= 0
    ) && typeof value.summary.truncated === 'boolean'
  )
}

function defaultStorage() {
  try { return globalThis.localStorage ?? null } catch { return null }
}

export function saveSymbolIndex(index, storage = defaultStorage()) {
  if (!isValidSymbolIndex(index) || !storage) return false
  try {
    storage.setItem(REPOSITORY_SYMBOLS_KEY, JSON.stringify(index))
    return true
  } catch { return false }
}

export function loadSymbolIndex(storage = defaultStorage()) {
  if (!storage) return null
  try {
    const raw = storage.getItem(REPOSITORY_SYMBOLS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return isValidSymbolIndex(parsed) ? parsed : null
  } catch { return null }
}

export function clearSymbolIndex(storage = defaultStorage()) {
  if (!storage) return false
  try { storage.removeItem(REPOSITORY_SYMBOLS_KEY); return true } catch { return false }
}
