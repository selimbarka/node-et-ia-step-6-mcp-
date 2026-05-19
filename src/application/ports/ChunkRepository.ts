import type { Chunk, RankedChunk } from '../../domain/rag/Chunk.js'

/** Outbound port — persists and retrieves document chunks with their embeddings. */
export interface ChunkRepository {
  insert(chunk: Chunk): void
  findSimilar(queryEmbedding: number[], k: number): RankedChunk[]
  count(): number
  deleteAll(): void
}
