import type { FastifyPluginAsync } from 'fastify'
import { startSse, abortOnSocketClose, isAbortError } from '../sse.js'

const bodySchema = {
  type: 'object',
  required: ['message'],
  properties: { message: { type: 'string', minLength: 1, maxLength: 4096 } },
  additionalProperties: false,
} as const

export const agentRoute: FastifyPluginAsync = async (app) => {
  app.post('/chat/agent', { schema: { body: bodySchema } }, async (request, reply) => {
    const { message } = request.body as { message: string }
    const { signal, cleanup } = abortOnSocketClose(request)
    const sendEvent = startSse(reply)

    try {
      for await (const event of app.useCases.runAgentLoop.execute(message, signal)) {
        sendEvent(event)
      }
    } catch (err) {
      if (!isAbortError(err)) {
        request.log.error(err, 'Agent error')
        sendEvent({ type: 'error', message: err instanceof Error ? err.message : 'Unknown error' })
      }
    } finally {
      cleanup()
      reply.raw.end()
    }
  })
}
