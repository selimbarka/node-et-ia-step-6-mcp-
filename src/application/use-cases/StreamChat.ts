import type { LLMPort } from '../ports/LLMPort.js'
import type { StreamEvent } from '../StreamEvent.js'

/** Stateless single-turn chat — no history, no persistence. */
export class StreamChat {
  constructor(private readonly llm: LLMPort) {}

  async *execute(message: string, signal?: AbortSignal): AsyncGenerator<StreamEvent> {
    const stream = this.llm.streamChat(
      [{ role: 'user', content: message }],
      signal,
    )

    for await (const chunk of stream) {
      if (chunk.type === 'token') {
        yield { type: 'token', value: chunk.content }
      } else if (chunk.type === 'done') {
        yield { type: 'done' }
      }
    }
  }
}
