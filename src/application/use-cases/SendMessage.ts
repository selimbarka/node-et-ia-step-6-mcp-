import type { ConversationRepository } from '../ports/ConversationRepository.js'
import type { LLMPort, LLMMessage } from '../ports/LLMPort.js'
import type { StreamEvent } from '../StreamEvent.js'
import { NotFoundError } from '../../domain/errors.js'

/**
 * Adds a user message to a persistent conversation, streams the assistant reply,
 * then persists the full assistant response once the stream ends.
 */
export class SendMessage {
  constructor(
    private readonly repo: ConversationRepository,
    private readonly llm: LLMPort,
  ) {}

  /** @throws {NotFoundError} if the conversation does not exist */
  async *execute(
    conversationId: number,
    userMessage: string,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamEvent> {
    const conv = this.repo.findById(conversationId)
    if (!conv) throw new NotFoundError(`Conversation ${conversationId} introuvable`)

    const isFirst = this.repo.countMessages(conversationId) === 0
    if (isFirst) {
      this.repo.updateTitle(conversationId, userMessage.slice(0, 60))
    }

    this.repo.addMessage(conversationId, 'user', userMessage)

    const history = this.repo.findMessages(conversationId)
    const ollamaMessages: LLMMessage[] = history.map((m) => ({
      role: m.role,
      content: m.content,
    }))

    let fullResponse = ''

    const stream = this.llm.streamChat(ollamaMessages, signal)

    for await (const chunk of stream) {
      if (chunk.type === 'token') {
        fullResponse += chunk.content
        yield { type: 'token', value: chunk.content }
      } else if (chunk.type === 'done') {
        this.repo.addMessage(conversationId, 'assistant', fullResponse)
        yield { type: 'done' }
      }
    }
  }
}
