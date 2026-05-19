import type Database from 'better-sqlite3'
import type { ChunkRepository } from '../../application/ports/ChunkRepository.js'
import type { Chunk, RankedChunk } from '../../domain/rag/Chunk.js'
import { cosineSimilarity } from '../../domain/rag/similarity.js'

interface ChunkRow {
  id: number
  source: string
  section: string
  position: number
  content: string
  embedding: string  // JSON-serialised number[]
}

const MIN_SIMILARITY = 0.65

export class SQLiteChunkRepository implements ChunkRepository {
  private readonly stmtInsert: Database.Statement<[string, string, number, string, string]>
  private readonly stmtFindAll: Database.Statement<[], ChunkRow>
  private readonly stmtCount: Database.Statement<[], { count: number }>
  private readonly stmtDeleteAll: Database.Statement<[]>

  constructor(db: Database.Database) {
    this.stmtInsert = db.prepare<[string, string, number, string, string]>(
      'INSERT INTO chunks (source, section, position, content, embedding) VALUES (?, ?, ?, ?, ?)',
    )
    this.stmtFindAll = db.prepare<[], ChunkRow>(
      'SELECT id, source, section, position, content, embedding FROM chunks',
    )
    this.stmtCount = db.prepare<[], { count: number }>(
      'SELECT COUNT(*) as count FROM chunks',
    )
    this.stmtDeleteAll = db.prepare<[]>('DELETE FROM chunks')
  }

  insert(chunk: Chunk): void {
    this.stmtInsert.run(
      chunk.source,
      chunk.section,
      chunk.position,
      chunk.content,
      JSON.stringify(chunk.embedding),
    )
  }

  findSimilar(queryEmbedding: number[], k: number): RankedChunk[] {
    const rows = this.stmtFindAll.all()

    return rows
      .map((row) => {
        const embedding = JSON.parse(row.embedding) as number[]
        return {
          source: row.source,
          section: row.section,
          content: row.content,
          similarity: cosineSimilarity(queryEmbedding, embedding),
        }
      })
      .filter((c) => c.similarity >= MIN_SIMILARITY)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, k)
  }

  count(): number {
    return this.stmtCount.get()?.count ?? 0
  }

  deleteAll(): void {
    this.stmtDeleteAll.run()
  }
}
