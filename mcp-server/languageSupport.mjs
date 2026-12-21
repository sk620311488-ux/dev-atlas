// Backwards-compatible MCP entry point. Shared language adapters live in src/lib/languages.
export {
  languageForPath,
  extractAdditionalSymbols,
  extractAdditionalImports,
  buildAdditionalDependencyGraph,
} from '../src/lib/languages/adapters.mjs'
