import test from 'node:test'
import assert from 'node:assert/strict'
import {
  evaluateFeatureAccess,
  getFeatureAccessPolicy,
  listFeatureAccessPolicies,
} from './accessPolicy.mjs'

test('core local features remain available without an account', () => {
  for (const feature of ['local-repository-analysis', 'mcp-local-tools', 'public-github-import']) {
    const result = evaluateFeatureAccess({ feature })
    assert.equal(result.allowed, true, feature)
    assert.equal(result.authenticationRequired, false, feature)
  }
})

test('optional local Git and pre-push features require opt-in, not sign-in', () => {
  for (const feature of ['local-git-history', 'pre-push-blocking']) {
    const result = evaluateFeatureAccess({ feature })
    assert.equal(result.allowed, false)
    assert.deepEqual(result.requiredActions, ['explicit-consent'])
    assert.equal(result.authenticationRequired, false)
    assert.equal(evaluateFeatureAccess({ feature, explicitConsent: true }).allowed, true)
  }
})

test('private GitHub access requires explicit GitHub authorization, not a DevAtlas account', () => {
  const denied = evaluateFeatureAccess({ feature: 'private-github-import' })
  assert.equal(denied.allowed, false)
  assert.deepEqual(denied.requiredActions, ['authorize-github'])
  assert.equal(evaluateFeatureAccess({
    feature: 'private-github-import',
    authorizedProviders: ['github'],
    explicitConsent: true,
  }).allowed, true)
})

test('cloud sync is the only current policy that requires a DevAtlas account', () => {
  const denied = evaluateFeatureAccess({ feature: 'cloud-sync' })
  assert.deepEqual(denied.requiredActions, ['sign-in', 'explicit-consent'])
  assert.equal(evaluateFeatureAccess({
    feature: 'cloud-sync',
    authenticated: true,
    explicitConsent: true,
  }).allowed, true)
})

test('policy lookup rejects unknown features and exposes the complete policy list', () => {
  assert.throws(() => getFeatureAccessPolicy('unknown'), /Unknown DevAtlas feature/)
  for (const feature of ['toString', 'constructor', '__proto__']) {
    assert.throws(() => getFeatureAccessPolicy(feature), /Unknown DevAtlas feature/)
  }
  assert.ok(listFeatureAccessPolicies().some((item) => item.feature === 'mcp-local-tools'))
})
