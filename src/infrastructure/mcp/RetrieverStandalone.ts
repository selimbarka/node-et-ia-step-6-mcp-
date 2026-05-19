import type { EmbeddingPort } from '../../application/ports/EmbeddingPort.js'
import type { DocumentLoader } from '../../application/ports/DocumentLoader.js'
import type { RankedChunk } from '../../domain/rag/Chunk.js'
import { chunkMarkdown } from '../../domain/rag/chunker.js'
import { cosineSimilarity } from '../../domain/rag/similarity.js'

interface CachedChunk {
  source: string
  section: string
  content: string
  embedding: number[]
}

const MIN_SIMILARITY = 0.65

/**
 * In-memory retriever for the standalone MCP server.
 * Loads and embeds all docs on first call, then caches them for subsequent searches.
 * Not suitable for large document sets — use the SQLite-backed repository in production.
 */
export class RetrieverStandalone {
  private cache: CachedChunk[] | null = null

  async search(
    query: string,
    k: number,
    embedding: EmbeddingPort,
    loader: DocumentLoader,
  ): Promise<RankedChunk[]> {
    if (!this.cache) {
      this.cache = await this.buildCache(embedding, loader)
    }

    const queryVec = await embedding.embed(query)

    return this.cache
      .map((c) => ({
        source: c.source,
        section: c.section,
        content: c.content,
        similarity: Math.round(cosineSimilarity(queryVec, c.embedding) * 1000) / 1000,
      }))
      .filter((c) => c.similarity >= MIN_SIMILARITY)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, k)
  }

  private async buildCache(
    embedding: EmbeddingPort,
    loader: DocumentLoader,
  ): Promise<CachedChunk[]> {
    const docs = await loader.loadMarkdownFiles()
    const result: CachedChunk[] = []

    for (const doc of docs) {
      const chunks = chunkMarkdown(doc.content, doc.filename)
      for (const chunk of chunks) {
        const vec = await embedding.embed(chunk.content)
        result.push({ ...chunk, embedding: vec })
      }
    }

    return result
  }
}
