import { McpServer } from '@modelcontextprotocol/server'
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio'
import * as z from 'zod/v4'
import { analyzePushRisk } from './prePushAdvisory.mjs'
import { readAuthorizedGithubGraph } from './authorizedGithubQuery.mjs'
import { createGitHistoryQueries } from './gitHistoryQuery.mjs'
import { createCodebaseService } from './codebase.mjs'
import { createAnalysisEnvelope, EVIDENCE_STATUSES } from '../src/lib/intelligence/contracts.mjs'
import { listFeatureAccessPolicies, evaluateFeatureAccess } from '../src/lib/intelligence/accessPolicy.mjs'
import { listBackendProviders, createBackendConnectionDescriptor, evaluateBackendConnection } from '../src/lib/intelligence/backendConnections.mjs'

const repositoryPath = process.argv[2] || process.env.DEVATLAS_REPOSITORY_PATH
if (!repositoryPath) {
  console.error('Usage: npm run mcp:start -- <absolute-repository-path>')
  console.error('Or set DEVATLAS_REPOSITORY_PATH to an absolute repository path.')
  process.exit(2)
}

const service = await createCodebaseService(repositoryPath)
await service.refresh()
const gitHistoryQueries = createGitHistoryQueries({repositoryPath,service,enabled:process.env.DEVATLAS_GIT_HISTORY==='1',storeDirectory:process.env.DEVATLAS_GIT_HISTORY_STORE})

const server = new McpServer(
  { name: 'devatlas', version: '0.2.0' },
  {
    instructions: 'You are connected to a local DevAtlas code intelligence index. Start with get_repository_summary or search_code. Use get_symbol_context and get_file for evidence. Use get_function_call_graph for a separate function-level call graph and analyze_function_impact for potential callers affected by a function change. Function edges are heuristic static-name candidates, not compiler guarantees. Use get_dependencies and analyze_impact for verified file import relationships. Only edges labelled verified are confirmed internal imports. Refresh after repository changes. Do not treat heuristic results as compiler guarantees.',
  },
)

function result(value) {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] }
}

function failure(error) {
  return { content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }], isError: true }
}

function register(name, description, schema, handler) {
  server.registerTool(name, { description, inputSchema: schema }, async (args) => {
    try { return result(await handler(args)) } catch (error) { return failure(error) }
  })
}

register('get_intelligence_capabilities', 'Describe the DevAtlas intelligence schema, evidence status vocabulary, available interfaces, and sign-in/consent policy. This tool is read-only and does not request authentication.', z.object({}), () => createAnalysisEnvelope({ kind: 'capability-manifest', data: { interfaces: ['browser', 'desktop', 'mcp'], authentication: { mandatorySignIn: false, localCoreRequiresAccount: false, privateGitHubRequiresProviderAuthorization: true, cloudSyncRequiresOptionalAccount: true }, featureAccess: listFeatureAccessPolicies(), evidenceStatuses: EVIDENCE_STATUSES, policy: ['Local repository analysis and local MCP tools work without a DevAtlas account.', 'Public GitHub import does not require sign-in.', 'Private GitHub access requires explicit GitHub authorization only when requested.', 'Cloud sync is optional and may require an account.', 'Local Git history and pre-push blocking require explicit opt-in.'] }, limitations: ['M27 has limited inferred full-stack analysis. M28 provides opt-in local Git metadata and path context; M29 supports separately authorized local graph snapshots; M30 provides an opt-in local dry-run advisory (no hook or blocking).'] }))
register('get_full_stack_architecture', 'Analyze the configured local repository snapshot for bounded inferred cross-layer relationships (literal API calls, routes, named functions, services and SQL tables). Static candidates are not runtime proof. No source or credentials are accepted as tool arguments.', z.object({ limit: z.number().int().min(1).max(2000).optional() }), ({ limit }) => service.getFullStackArchitecture({ limit }))
register('list_backend_providers', 'List optional read-only backend metadata provider capabilities. No credentials are requested or stored by this tool.', z.object({}), () => ({ providers: listBackendProviders(), policy: evaluateFeatureAccess({ feature: 'optional-backend-metadata' }) }))
register('evaluate_backend_connection', 'Evaluate whether an optional backend metadata connection is ready. This tool never accepts or returns credentials; credentials must be supplied through a separately secured provider integration.', z.object({ provider: z.enum(['supabase','firebase']), project_ref: z.string().min(1), enabled: z.boolean(), explicit_consent: z.boolean(), credential_available: z.boolean() }), ({ provider, project_ref, enabled, explicit_consent, credential_available }) => {
 const descriptor = createBackendConnectionDescriptor({ provider, projectRef: project_ref, enabled, credentialPresent: credential_available })
 return evaluateBackendConnection(descriptor, { explicitConsent: explicit_consent, credentialAvailable: credential_available })
})
register('get_git_change_timeline', 'Read bounded HEAD-reachable local commit metadata or a retained local snapshot. Requires explicit local MCP process opt-in. No patch bodies, network requests, writes, or arbitrary paths.', z.object({source:z.enum(['live','stored']).optional(),limit:z.number().int().min(1).max(25).optional()}), args=>gitHistoryQueries.timeline(args))
register('get_git_commit_context', 'Match changed paths from a previously queried history snapshot to the current full-stack architecture nodes; not historical analysis or a verified impact report.', z.object({commit_id:z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/)}), ({commit_id})=>gitHistoryQueries.context({commitId:commit_id}))
register('get_authorized_github_graph', 'Read a bounded metadata-only authorized GitHub graph from the owner-configured local snapshot. Explicit MCP process opt-in required; no network, tokens, or caller-provided paths.', z.object({limit:z.number().int().min(1).max(200).optional()}), ({limit})=>readAuthorizedGithubGraph({enabled:process.env.DEVATLAS_AUTHORIZED_GITHUB==='1',snapshotPath:process.env.DEVATLAS_AUTHORIZED_GITHUB_SNAPSHOT,limit}))
register('analyze_push_risk', 'Opt-in local dry-run for explicit old/new commit hashes; examines immutable commit trees and bounded local changes. Advisory only, never pushes or blocks. No arbitrary paths, source bodies or network.', z.object({old_commit:z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/),new_commit:z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/)}), ({old_commit,new_commit})=>analyzePushRisk(repositoryPath,{oldCommit:old_commit,newCommit:new_commit,explicitConsent:process.env.DEVATLAS_PRE_PUSH_ADVISORY==='1'}))
register('get_repository_summary', 'Get the indexed repository identity, coverage, module/file/symbol counts, dependency counts, and analysis limitations.', z.object({}), () => service.getSummary())
register('refresh_repository_index', 'Re-scan the configured local repository after files have changed. Reads source locally and does not upload it.', z.object({}), () => service.refresh())
register('search_code', 'Search indexed file paths and extracted symbols across Dart, Python, JavaScript, TypeScript, Java, Go, and Rust by name, kind, path, or declaration signature.', z.object({ query: z.string().min(1), limit: z.number().int().min(1).max(100).optional() }), ({ query, limit }) => service.searchCode(query, limit))
register('get_symbol_context', 'Find a symbol and return its declaration evidence plus incoming/outgoing verified file dependencies. A symbol may appear in multiple files; provide file_path to disambiguate.', z.object({ symbol_name: z.string().min(1), file_path: z.string().optional() }), ({ symbol_name, file_path }) => service.getSymbolContext(symbol_name, file_path))
register('get_function_call_graph', 'Return a separate function/method call graph. Optionally scope it to one file or symbol; this does not add function nodes to the main architecture graph. Edges are heuristic static-name candidates and include source-line evidence.', z.object({ file_path: z.string().optional(), symbol_id: z.string().optional(), limit: z.number().int().min(1).max(2000).optional() }), ({ file_path, symbol_id, limit }) => service.getFunctionCallGraph({ filePath: file_path, symbolId: symbol_id, limit }))
register('analyze_function_impact', 'Find direct and transitive callers of a function/method using the separate function call graph. Results are potential impact, not a guarantee of runtime breakage.', z.object({ symbol_id: z.string().min(1), max_depth: z.number().int().min(1).max(50).optional() }), ({ symbol_id, max_depth }) => service.getFunctionImpact(symbol_id, max_depth))
register('get_dependencies', 'Return incoming/outgoing verified imports and unresolved imports for one indexed source file, with source-line evidence.', z.object({ file_path: z.string().min(1) }), ({ file_path }) => service.getDependencies(file_path))
register('analyze_impact', 'Find files that potentially depend on a selected file by reverse traversal of verified imports. This is not a guarantee of breakage.', z.object({ file_path: z.string().min(1), max_depth: z.number().int().min(1).max(50).optional() }), ({ file_path, max_depth }) => service.analyzeImpact(file_path, max_depth))
register('list_modules', 'List repository modules and verified cross-module dependency relationships.', z.object({}), () => service.listModules())
register('get_module', 'Get the files and verified relationships for one module ID or module path.', z.object({ module_id: z.string().min(1) }), ({ module_id }) => service.getModule(module_id))
register('get_file', 'Read a bounded excerpt from an indexed source file. Paths must refer to files inside the configured repository.', z.object({ file_path: z.string().min(1), start_line: z.number().int().min(1).optional(), end_line: z.number().int().min(1).optional() }), ({ file_path, start_line, end_line }) => service.getFile(file_path, start_line, end_line))

const transport = new StdioServerTransport()
await server.connect(transport)
console.error('DevAtlas MCP server connected over stdio.')

