import '@fastify/sensible'
import type { StreamChat } from '../../application/use-cases/StreamChat.js'
import type { SendMessage } from '../../application/use-cases/SendMessage.js'
import type { RunAgentLoop } from '../../application/use-cases/RunAgentLoop.js'
import type { RagQuery } from '../../application/use-cases/RagQuery.js'
import type { IndexDocuments } from '../../application/use-cases/IndexDocuments.js'
import type { ManageConversation } from '../../application/use-cases/ManageConversation.js'

export interface AppUseCases {
  streamChat: StreamChat
  sendMessage: SendMessage
  runAgentLoop: RunAgentLoop
  ragQuery: RagQuery
  indexDocuments: IndexDocuments
  manageConversation: ManageConversation
}

declare module 'fastify' {
  interface FastifyInstance {
    useCases: AppUseCases
  }
}
