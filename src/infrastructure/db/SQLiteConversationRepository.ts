import type Database from 'better-sqlite3'
import type { ConversationRepository } from '../../application/ports/ConversationRepository.js'
import type { Conversation, ConversationSummary } from '../../domain/conversation/Conversation.js'
import type { Message, MessageRole } from '../../domain/conversation/Message.js'

interface ConversationRow {
  id: number
  title: string
  createdAt: string
}

interface ConversationSummaryRow extends ConversationRow {
  messageCount: number
}

interface MessageRow {
  id: number
  conversationId: number
  role: string
  content: string
  createdAt: string
}

export class SQLiteConversationRepository implements ConversationRepository {
  private readonly stmtCreate: Database.Statement<[string], ConversationRow>
  private readonly stmtFindAll: Database.Statement<[], ConversationSummaryRow>
  private readonly stmtFindById: Database.Statement<[number], ConversationRow>
  private readonly stmtDelete: Database.Statement<[number]>
  private readonly stmtUpdateTitle: Database.Statement<[string, number]>
  private readonly stmtFindMessages: Database.Statement<[number], MessageRow>
  private readonly stmtAddMessage: Database.Statement<[number, string, string], MessageRow>
  private readonly stmtCountMessages: Database.Statement<[number], { count: number }>

  constructor(db: Database.Database) {
    this.stmtCreate = db.prepare<[string], ConversationRow>(
      'INSERT INTO conversations (title) VALUES (?) RETURNING *',
    )
    this.stmtFindAll = db.prepare<[], ConversationSummaryRow>(`
      SELECT c.id, c.title, c.createdAt, COUNT(m.id) AS messageCount
      FROM conversations c
      LEFT JOIN messages m ON m.conversationId = c.id
      GROUP BY c.id ORDER BY c.createdAt DESC
    `)
    this.stmtFindById = db.prepare<[number], ConversationRow>(
      'SELECT * FROM conversations WHERE id = ?',
    )
    this.stmtDelete = db.prepare<[number]>(
      'DELETE FROM conversations WHERE id = ?',
    )
    this.stmtUpdateTitle = db.prepare<[string, number]>(
      'UPDATE conversations SET title = ? WHERE id = ?',
    )
    this.stmtFindMessages = db.prepare<[number], MessageRow>(
      'SELECT * FROM messages WHERE conversationId = ? ORDER BY id',
    )
    this.stmtAddMessage = db.prepare<[number, string, string], MessageRow>(
      'INSERT INTO messages (conversationId, role, content) VALUES (?, ?, ?) RETURNING *',
    )
    this.stmtCountMessages = db.prepare<[number], { count: number }>(
      'SELECT COUNT(*) as count FROM messages WHERE conversationId = ?',
    )
  }

  create(title: string): Conversation {
    const row = this.stmtCreate.get(title)
    if (!row) throw new Error('INSERT RETURNING returned no row')
    return row
  }

  findAll(): ConversationSummary[] {
    return this.stmtFindAll.all()
  }

  findById(id: number): Conversation | null {
    return this.stmtFindById.get(id) ?? null
  }

  delete(id: number): boolean {
    const result = this.stmtDelete.run(id)
    return result.changes > 0
  }

  updateTitle(id: number, title: string): void {
    this.stmtUpdateTitle.run(title, id)
  }

  findMessages(conversationId: number): Message[] {
    return this.stmtFindMessages.all(conversationId).map((row) => ({
      ...row,
      role: row.role as MessageRole,
    }))
  }

  addMessage(conversationId: number, role: MessageRole, content: string): Message {
    const row = this.stmtAddMessage.get(conversationId, role, content)
    if (!row) throw new Error('INSERT RETURNING returned no row')
    return { ...row, role }
  }

  countMessages(conversationId: number): number {
    const row = this.stmtCountMessages.get(conversationId)
    return row?.count ?? 0
  }
}
