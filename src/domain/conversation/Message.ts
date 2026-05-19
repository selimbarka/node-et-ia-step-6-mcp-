/** Roles persisted in the database (tool messages are never stored). */
export type MessageRole = 'user' | 'assistant' | 'system'

export interface Message {
  id: number
  conversationId: number
  role: MessageRole
  content: string
  createdAt: string
}
