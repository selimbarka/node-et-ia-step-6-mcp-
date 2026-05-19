import type { FastifyReply, FastifyRequest } from 'fastify'

export function startSse(reply: FastifyReply): (payload: unknown) => void {
  reply.raw.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  return (payload) => reply.raw.write(`data: ${JSON.stringify(payload)}\n\n`)
}

export function abortOnSocketClose(request: FastifyRequest): {
  signal: AbortSignal
  cleanup: () => void
} {
  const controller = new AbortController()
  const onClose = (): void => controller.abort()
  request.socket.once('close', onClose)
  return {
    signal: controller.signal,
    cleanup: () => request.socket.removeListener('close', onClose),
  }
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError'
}
