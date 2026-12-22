export const INTELLIGENCE_SCHEMA_VERSION = 1

export const EVIDENCE_STATUSES = Object.freeze([
  'verified',
  'inferred',
  'unresolved',
  'runtime-observed',
])

const ANALYSIS_METHODS = new Set([
  'static-analysis',
  'manifest-analysis',
  'git-analysis',
  'runtime-observation',
  'user-provided',
])

function nonEmptyString(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(`${label} must be a non-empty string.`)
  return value.trim()
}

function safeEvidencePath(value) {
  const path = nonEmptyString(value, 'Evidence path').replace(/\\/g, '/')
  if (path.startsWith('/') || /^[A-Za-z]:/.test(path) || path.split('/').some((part) => part === '..')) {
    throw new TypeError('Evidence path must be repository-relative and cannot traverse outside the repository.')
  }
  return path.replace(/^\.\//, '')
}

function positiveLine(value, label) {
  if (!Number.isInteger(value) || value < 1) throw new TypeError(`${label} must be a positive integer.`)
  return value
}

export function normalizeEvidenceStatus(status) {
  if (!EVIDENCE_STATUSES.includes(status)) {
    throw new TypeError(`Evidence status must be one of: ${EVIDENCE_STATUSES.join(', ')}.`)
  }
  return status
}

export function createEvidenceRecord({
  path,
  lineStart,
  lineEnd = lineStart,
  status = 'inferred',
  method = 'static-analysis',
  detail,
} = {}) {
  const safePath = safeEvidencePath(path)
  const start = positiveLine(lineStart, 'lineStart')
  const end = positiveLine(lineEnd, 'lineEnd')
  if (end < start) throw new TypeError('lineEnd cannot be before lineStart.')
  if (!ANALYSIS_METHODS.has(method)) throw new TypeError('Unsupported evidence method.')
  if (detail !== undefined && typeof detail !== 'string') throw new TypeError('Evidence detail must be a string when provided.')

  return Object.freeze({
    path: safePath,
    lineStart: start,
    lineEnd: end,
    status: normalizeEvidenceStatus(status),
    method,
    ...(detail ? { detail } : {}),
  })
}

export function createAnalysisEnvelope({
  kind,
  data,
  evidence = [],
  limitations = [],
  generatedAt = new Date().toISOString(),
} = {}) {
  const normalizedKind = nonEmptyString(kind, 'Analysis kind')
  if (data === undefined) throw new TypeError('Analysis data is required.')
  if (!Array.isArray(evidence)) throw new TypeError('Evidence must be an array.')
  if (!Array.isArray(limitations) || limitations.some((item) => typeof item !== 'string')) {
    throw new TypeError('Limitations must be an array of strings.')
  }
  if (Number.isNaN(Date.parse(generatedAt))) throw new TypeError('generatedAt must be a valid date string.')

  const normalizedEvidence = evidence.map((item) => createEvidenceRecord(item))
  return Object.freeze({
    schemaVersion: INTELLIGENCE_SCHEMA_VERSION,
    kind: normalizedKind,
    generatedAt,
    data,
    evidence: Object.freeze(normalizedEvidence),
    limitations: Object.freeze([...limitations]),
  })
}
