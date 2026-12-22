import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createAnalysisEnvelope,
  createEvidenceRecord,
  normalizeEvidenceStatus,
} from './contracts.mjs'

test('evidence records normalize repository-relative paths and preserve provenance', () => {
  assert.deepEqual(createEvidenceRecord({
    path: './src/App.tsx',
    lineStart: 12,
    lineEnd: 15,
    status: 'verified',
    method: 'static-analysis',
  }), {
    path: 'src/App.tsx',
    lineStart: 12,
    lineEnd: 15,
    status: 'verified',
    method: 'static-analysis',
  })
})

test('evidence rejects unsafe paths and invalid line ranges', () => {
  assert.throws(() => createEvidenceRecord({ path: '../secrets.txt', lineStart: 1 }), /repository-relative/)
  assert.throws(() => createEvidenceRecord({ path: 'C:../outside.txt', lineStart: 1 }), /repository-relative/)
  assert.throws(() => createEvidenceRecord({ path: 'src/a.ts', lineStart: 8, lineEnd: 3 }), /cannot be before/)
  assert.throws(() => createEvidenceRecord({ path: 'src/a.ts', lineStart: 0 }), /positive integer/)
})

test('evidence status is a closed vocabulary', () => {
  for (const status of ['verified', 'inferred', 'unresolved', 'runtime-observed']) {
    assert.equal(normalizeEvidenceStatus(status), status)
  }
  assert.throws(() => normalizeEvidenceStatus('guaranteed'), /must be one of/)
})

test('analysis envelopes carry a version, timestamp, evidence and limitations', () => {
  const result = createAnalysisEnvelope({
    kind: 'dependency-analysis',
    data: { edgeCount: 1 },
    evidence: [{ path: 'src/App.tsx', lineStart: 4, status: 'verified' }],
    limitations: ['Static analysis is not runtime proof.'],
    generatedAt: '2026-12-22T12:00:00.000Z',
  })
  assert.equal(result.schemaVersion, 1)
  assert.equal(result.kind, 'dependency-analysis')
  assert.equal(result.evidence[0].status, 'verified')
  assert.equal(result.data.edgeCount, 1)
  assert.equal(Object.isFrozen(result.evidence), true)
  assert.throws(() => createAnalysisEnvelope({ kind: 'missing-data' }), /Analysis data is required/)
})
