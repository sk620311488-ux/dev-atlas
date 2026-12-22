import { createBackendConnectionDescriptor, readBackendMetadata } from '../src/lib/intelligence/backendConnections.mjs'

const [provider, projectRef, consent, ...extra] = process.argv.slice(2)
if (!provider || !projectRef || consent !== '--consent' || extra.length) {
  console.error('Usage: node mcp-server/backend-metadata-cli.mjs <supabase|firebase> <project-ref> --consent')
  console.error('Supply a least-privilege provider access token through DEVATLAS_BACKEND_TOKEN in the local process environment. Never put tokens in command arguments or source.')
  process.exitCode = 2
} else {
  try {
    const token = process.env.DEVATLAS_BACKEND_TOKEN
    delete process.env.DEVATLAS_BACKEND_TOKEN
    const descriptor = createBackendConnectionDescriptor({provider,projectRef,enabled:true})
    const metadata = await readBackendMetadata(descriptor,{explicitConsent:true,token})
    console.log(JSON.stringify(metadata,null,2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Backend metadata request failed.')
    process.exitCode = 1
  }
}
