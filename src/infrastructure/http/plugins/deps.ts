import fp from 'fastify-plugin'
import Database from 'better-sqlite3'
import { join } from 'node:path'
import type { FastifyPluginAsync } from 'fastify'
import { SQL_SCHEMA } from '../../db/schema.js'
import { SQLiteConversationRepository } from '../../db/SQLiteConversationRepository.js'
import { SQLiteChunkRepository } from '../../db/SQLiteChunkRepository.js'
import { OllamaAdapter } from '../../llm/OllamaAdapter.js'
import { ToolRegistry, toolDefinitions } from '../../tools/ToolRegistry.js'
import { FileSystemDocumentLoader } from '../../documents/FileSystemDocumentLoader.js'
import { StreamChat } from '../../../application/use-cases/StreamChat.js'
import { SendMessage } from '../../../application/use-cases/SendMessage.js'
import { RunAgentLoop } from '../../../application/use-cases/RunAgentLoop.js'
import { RagQuery } from '../../../application/use-cases/RagQuery.js'
import { IndexDocuments } from '../../../application/use-cases/IndexDocuments.js'
import { ManageConversation } from '../../../application/use-cases/ManageConversation.js'
import type { AppUseCases } from '../types.js'

const DB_PATH = process.env['DB_PATH'] ?? join(process.cwd(), 'data.db')
const OLLAMA_URL = process.env['OLLAMA_URL'] ?? 'http://localhost:11434'
const CHAT_MODEL = process.env['OLLAMA_MODEL'] ?? 'llama3.2'
const EMBED_MODEL = process.env['EMBED_MODEL'] ?? 'nomic-embed-text'
const DOCS_DIR = join(process.cwd(), 'docs')

const depsPlugin: FastifyPluginAsync = async (app) => {
  const db = new Database(DB_PATH)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.exec(SQL_SCHEMA)

  const convRepo = new SQLiteConversationRepository(db)
  const chunkRepo = new SQLiteChunkRepository(db)
  const ollama = new OllamaAdapter(OLLAMA_URL, CHAT_MODEL, EMBED_MODEL)
  const toolExec = new ToolRegistry()
  const docLoader = new FileSystemDocumentLoader(DOCS_DIR)

  const indexDocs = new IndexDocuments(docLoader, chunkRepo, ollama)

  const useCases: AppUseCases = {
    streamChat: new StreamChat(ollama),
    sendMessage: new SendMessage(convRepo, ollama),
    runAgentLoop: new RunAgentLoop(ollama, toolExec, toolDefinitions),
    ragQuery: new RagQuery(chunkRepo, ollama, ollama),
    indexDocuments: indexDocs,
    manageConversation: new ManageConversation(convRepo),
  }

  app.decorate('useCases', useCases)

  app.addHook('onClose', () => db.close())

  app.addHook('onReady', async () => {
    if (chunkRepo.count() === 0) {
      app.log.info('RAG: aucun chunk en base, indexation des documents...')
      try {
        const { files, chunks } = await indexDocs.execute()
        app.log.info(`RAG: indexed ${chunks} chunks from ${files} files`)
      } catch (err) {
        app.log.warn(
          { err: err instanceof Error ? err.message : String(err) },
          'RAG: indexation échouée (docs vides ou Ollama indisponible)',
        )
      }
    } else {
      app.log.info(`RAG: ${chunkRepo.count()} chunks déjà indexés`)
    }
  })
}

export default fp(depsPlugin, { name: 'deps' })
