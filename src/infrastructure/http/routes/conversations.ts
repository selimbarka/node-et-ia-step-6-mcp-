import type { FastifyPluginAsync } from 'fastify'
import { startSse, abortOnSocketClose, isAbortError } from '../sse.js'
import { NotFoundError } from '../../../domain/errors.js'

const messageSchema = {
  $id: 'Message',
  type: 'object',
  properties: {
    id: { type: 'integer' },
    conversationId: { type: 'integer' },
    role: { type: 'string' },
    content: { type: 'string' },
    createdAt: { type: 'string' },
  },
}

const conversationSchema = {
  $id: 'Conversation',
  type: 'object',
  properties: {
    id: { type: 'integer' },
    title: { type: 'string' },
    createdAt: { type: 'string' },
    messageCount: { type: 'integer' },
  },
}

export const conversationsRoute: FastifyPluginAsync = async (app) => {
  app.addSchema(messageSchema)
  app.addSchema(conversationSchema)

  app.post(
    '/conversations',
    { schema: { response: { 201: { $ref: 'Conversation#' } } } },
    async (_request, reply) => {
      const conv = app.useCases.manageConversation.create()
      return reply.status(201).send(conv)
    },
  )

  app.get(
    '/conversations',
    { schema: { response: { 200: { type: 'array', items: { $ref: 'Conversation#' } } } } },
    async () => app.useCases.manageConversation.list(),
  )

  app.get(
    '/conversations/:id',
    {
      schema: {
        params: { type: 'object', properties: { id: { type: 'integer' } } },
        response: {
          200: {
            type: 'object',
            properties: {
              id: { type: 'integer' },
              title: { type: 'string' },
              createdAt: { type: 'string' },
              messages: { type: 'array', items: { $ref: 'Message#' } },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: number }
      try {
        return app.useCases.manageConversation.get(id)
      } catch (err) {
        if (err instanceof NotFoundError) return reply.notFound(err.message)
        throw err
      }
    },
  )

  app.delete(
    '/conversations/:id',
    { schema: { params: { type: 'object', properties: { id: { type: 'integer' } } } } },
    async (request, reply) => {
      const { id } = request.params as { id: number }
      try {
        app.useCases.manageConversation.delete(id)
        return reply.status(204).send()
      } catch (err) {
        if (err instanceof NotFoundError) return reply.notFound(err.message)
        throw err
      }
    },
  )

  app.post(
    '/conversations/:id/messages',
    {
      schema: {
        params: { type: 'object', properties: { id: { type: 'integer' } } },
        body: {
          type: 'object',
          required: ['message'],
          properties: { message: { type: 'string', minLength: 1, maxLength: 4096 } },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: number }
      const { message } = request.body as { message: string }
      const { signal, cleanup } = abortOnSocketClose(request)
      const sendEvent = startSse(reply)

      try {
        for await (const event of app.useCases.sendMessage.execute(id, message, signal)) {
          sendEvent(event)
        }
      } catch (err) {
        if (err instanceof NotFoundError) {
          reply.raw.end()
          cleanup()
          return reply.notFound(err.message)
        }
        if (!isAbortError(err)) {
          request.log.error(err, 'Conversation stream error')
          sendEvent({ type: 'error', message: err instanceof Error ? err.message : 'Unknown error' })
        }
      } finally {
        cleanup()
        reply.raw.end()
      }
    },
  )
}
