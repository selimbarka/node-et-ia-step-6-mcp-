import type { FastifyPluginAsync } from 'fastify'
import { startSse, abortOnSocketClose, isAbortError } from '../sse.js'

export const ragRoute: FastifyPluginAsync = async (app) => {
  app.post('/rag/reindex', async (request, _reply) => {
    request.log.info('RAG: réindexation manuelle déclenchée')
    const result = await app.useCases.indexDocuments.execute()
    return { indexed: true, ...result }
  })

  app.post(
    '/rag/search',
    {
      schema: {
        body: {
          type: 'object',
          required: ['query'],
          properties: {
            query: { type: 'string', minLength: 1 },
            k: { type: 'integer', minimum: 1, maximum: 10, default: 4 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const { query, k = 4 } = request.body as { query: string; k?: number }
      const results = await app.useCases.ragQuery.search(query, k)
      return results.map((r) => ({
        source: r.source,
        section: r.section,
        content: r.content,
        similarity: Math.round(r.similarity * 1000) / 1000,
      }))
    },
  )

  app.post(
    '/chat/rag',
    {
      schema: {
        body: {
          type: 'object',
          required: ['message'],
          properties: { message: { type: 'string', minLength: 1, maxLength: 4096 } },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const { message } = request.body as { message: string }
      const { signal, cleanup } = abortOnSocketClose(request)
      const sendEvent = startSse(reply)

      try {
        for await (const event of app.useCases.ragQuery.execute(message, 4, signal)) {
          sendEvent(event)
        }
      } catch (err) {
        if (!isAbortError(err)) {
          request.log.error(err, 'RAG stream error')
          sendEvent({ type: 'error', message: err instanceof Error ? err.message : 'Unknown error' })
        }
      } finally {
        cleanup()
        reply.raw.end()
      }
    },
  )
}
