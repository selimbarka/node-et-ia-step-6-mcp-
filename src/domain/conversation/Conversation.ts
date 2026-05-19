import type { Message } from './Message.js'

export interface Conversation {
  id: number
  title: string
  createdAt: string
}

export interface ConversationSummary extends Conversation {
  messageCount: number
}

export interface ConversationDetail extends Conversation {
  messages: Message[]
}
