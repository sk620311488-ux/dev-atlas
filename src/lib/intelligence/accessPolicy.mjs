const FEATURE_POLICIES = Object.freeze({
  'local-repository-analysis': { authentication: 'none', consent: 'none' },
  'local-git-history': { authentication: 'none', consent: 'explicit-opt-in' },
  'public-github-import': { authentication: 'none', consent: 'user-initiated' },
  'mcp-local-tools': { authentication: 'none', consent: 'user-configured-local-process' },
  'private-github-import': { authentication: 'github-authorization', consent: 'explicit-authorization' },
  'optional-backend-metadata': { authentication: 'none', consent: 'explicit-opt-in' },
  'cloud-sync': { authentication: 'account', consent: 'explicit-opt-in' },
  'github-write-actions': { authentication: 'github-authorization', consent: 'per-action' },
  'pre-push-advisory': { authentication: 'none', consent: 'explicit-opt-in' },
  'pre-push-blocking': { authentication: 'none', consent: 'explicit-opt-in' },
})

export function getFeatureAccessPolicy(feature) {
  if (!Object.hasOwn(FEATURE_POLICIES, feature)) throw new TypeError(`Unknown DevAtlas feature: ${String(feature)}`)
  const policy = FEATURE_POLICIES[feature]
  if (!policy) throw new TypeError(`Unknown DevAtlas feature: ${String(feature)}`)
  return Object.freeze({
    feature,
    ...policy,
    coreAccessWithoutAccount: policy.authentication === 'none',
  })
}

export function evaluateFeatureAccess({
  feature,
  authenticated = false,
  authorizedProviders = [],
  explicitConsent = false,
} = {}) {
  const policy = getFeatureAccessPolicy(feature)
  const providerAuthorized = policy.authentication !== 'github-authorization' || authorizedProviders.includes('github')
  const accountReady = policy.authentication !== 'account' || authenticated
  const consentReady = policy.consent === 'explicit-authorization' ? providerAuthorized :
    policy.consent === 'none' || policy.consent === 'user-initiated' || policy.consent === 'user-configured-local-process' || explicitConsent

  const allowed = providerAuthorized && accountReady && consentReady
  const requiredActions = []
  if (!providerAuthorized) requiredActions.push('authorize-github')
  if (!accountReady) requiredActions.push('sign-in')
  if (!consentReady && policy.consent !== 'explicit-authorization') requiredActions.push('explicit-consent')

  return Object.freeze({
    feature,
    allowed,
    authenticationRequired: policy.authentication !== 'none',
    requiredActions,
    reason: allowed
      ? 'Access is available under the current local-first policy.'
      : 'This optional feature requires the listed authorization or consent before it can be used.',
  })
}

export function listFeatureAccessPolicies() {
  return Object.entries(FEATURE_POLICIES).map(([feature, policy]) => ({
    feature,
    ...policy,
    coreAccessWithoutAccount: policy.authentication === 'none',
  }))
}

