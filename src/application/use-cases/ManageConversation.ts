import type { ConversationRepository } from '../ports/ConversationRepository.js'
import type { Conversation, ConversationDetail, ConversationSummary } from '../../domain/conversation/Conversation.js'
import { NotFoundError } from '../../domain/errors.js'

/** Handles all CRUD operations on conversations. */
export class ManageConversation {
  constructor(private readonly repo: ConversationRepository) {}

  create(): Conversation {
    return this.repo.create('Nouvelle conversation')
  }

  list(): ConversationSummary[] {
    return this.repo.findAll()
  }

  /** @throws {NotFoundError} if the conversation does not exist */
  get(id: number): ConversationDetail {
    const conv = this.repo.findById(id)
    if (!conv) throw new NotFoundError(`Conversation ${id} introuvable`)
    const messages = this.repo.findMessages(id)
    return { ...conv, messages }
  }

  /** @throws {NotFoundError} if the conversation does not exist */
  delete(id: number): void {
    const deleted = this.repo.delete(id)
    if (!deleted) throw new NotFoundError(`Conversation ${id} introuvable`)
  }
}
