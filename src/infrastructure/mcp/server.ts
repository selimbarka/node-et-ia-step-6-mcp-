import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import { readFile, readdir } from 'node:fs/promises'
import { join, extname } from 'node:path'
import { OllamaAdapter } from '../llm/OllamaAdapter.js'
import { ToolRegistry, toolDefinitions } from '../tools/ToolRegistry.js'
import { FileSystemDocumentLoader } from '../documents/FileSystemDocumentLoader.js'
import { RetrieverStandalone } from './RetrieverStandalone.js'

const OLLAMA_URL = process.env['OLLAMA_URL'] ?? 'http://localhost:11434'
const CHAT_MODEL = process.env['OLLAMA_MODEL'] ?? 'llama3.2'
const EMBED_MODEL = process.env['EMBED_MODEL'] ?? 'nomic-embed-text'
const DOCS_DIR = join(process.cwd(), 'docs')

const ollama = new OllamaAdapter(OLLAMA_URL, CHAT_MODEL, EMBED_MODEL)
const toolRegistry = new ToolRegistry()
const docLoader = new FileSystemDocumentLoader(DOCS_DIR)
const retriever = new RetrieverStandalone()

const MCP_TOOLS = [
  ...toolDefinitions,
  {
    name: 'search_docs',
    description: 'Recherche les passages les plus pertinents dans la documentation Markdown.',
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string', description: 'Question ou sujet à rechercher' },
        k: { type: 'number', description: 'Nombre de résultats (défaut: 3)', default: 3 },
      },
    },
  },
]

const server = new Server(
  { name: 'mongpt', version: '1.0.0' },
  { capabilities: { tools: {}, resources: {} } },
)

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: MCP_TOOLS.map((t) => {
    if ('type' in t) {
      return { name: t.function.name, description: t.function.description, inputSchema: t.function.parameters }
    }
    return t
  }),
}))

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params

  process.stderr.write(`[MCP] tool_call: ${name} ${JSON.stringify(args)}\n`)

  try {
    let result: string

    if (name === 'search_docs') {
      const query = String(args['query'] ?? '')
      const k = Number(args['k'] ?? 3)
      const results = await retriever.search(query, k, ollama, docLoader)
      if (results.length === 0) {
        result = 'Aucun document pertinent trouvé.'
      } else {
        result = results
          .map((r) => `[${r.source}§${r.section}] (similarité: ${r.similarity})\n${r.content}`)
          .join('\n\n---\n\n')
      }
    } else {
      result = await toolRegistry.execute(name, args as Record<string, unknown>)
    }

    process.stderr.write(`[MCP] tool_result: ${result.slice(0, 100)}\n`)
    return { content: [{ type: 'text', text: result }], isError: false }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    process.stderr.write(`[MCP] tool_error: ${message}\n`)
    return { content: [{ type: 'text', text: `Erreur: ${message}` }], isError: true }
  }
})

server.setRequestHandler(ListResourcesRequestSchema, async () => {
  const files = await readdir(DOCS_DIR, { recursive: true })
  const resources = files
    .filter((f) => extname(f) === '.md')
    .map((f) => ({
      uri: `docs://${f}`,
      name: f,
      description: `Document Markdown: ${f}`,
      mimeType: 'text/markdown',
    }))
  return { resources }
})

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const uri = String(request.params.uri)
  const filename = uri.replace('docs://', '')
  const content = await readFile(join(DOCS_DIR, filename), 'utf8')
  return { contents: [{ uri, mimeType: 'text/markdown', text: content }] }
})

const transport = new StdioServerTransport()
await server.connect(transport)

process.stderr.write('[MCP] Serveur mongpt démarré — en attente sur stdin\n')
