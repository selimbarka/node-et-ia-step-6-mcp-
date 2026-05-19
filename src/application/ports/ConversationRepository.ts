import type { Conversation, ConversationSummary } from '../../domain/conversation/Conversation.js'
import type { Message, MessageRole } from '../../domain/conversation/Message.js'

/**
 * Outbound port — persists and retrieves conversations and their messages.
 * Synchronous because the reference implementation (SQLite/better-sqlite3) is sync.
 */
export interface ConversationRepository {
  create(title: string): Conversation
  findAll(): ConversationSummary[]
  findById(id: number): Conversation | null
  delete(id: number): boolean
  updateTitle(id: number, title: string): void
  findMessages(conversationId: number): Message[]
  addMessage(conversationId: number, role: MessageRole, content: string): Message
  countMessages(conversationId: number): number
}
