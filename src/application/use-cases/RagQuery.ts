import type { ChunkRepository } from '../ports/ChunkRepository.js'
import type { EmbeddingPort } from '../ports/EmbeddingPort.js'
import type { LLMPort } from '../ports/LLMPort.js'
import type { StreamEvent } from '../StreamEvent.js'
import type { RankedChunk } from '../../domain/rag/Chunk.js'

const RAG_SYSTEM_PROMPT =
  `Tu es un assistant qui répond UNIQUEMENT à partir du contexte ci-dessous.\n` +
  `Si le contexte ne contient pas la réponse, réponds exactement : ` +
  `"Je ne trouve pas l'information dans mes documents."\n` +
  `Cite tes sources entre crochets, format [fichier.md§section].`

/**
 * Retrieval-Augmented Generation: embeds the query, retrieves the top-k
 * most similar chunks, injects them as context, then streams the LLM reply.
 */
export class RagQuery {
  constructor(
    private readonly chunkRepo: ChunkRepository,
    private readonly embedding: EmbeddingPort,
    private readonly llm: LLMPort,
  ) {}

  /** Returns the top-k most relevant chunks for a query without calling the LLM. */
  async search(query: string, k = 4): Promise<RankedChunk[]> {
    const queryVector = await this.embedding.embed(query)
    return this.chunkRepo.findSimilar(queryVector, k)
  }

  async *execute(
    message: string,
    k = 4,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamEvent> {
    const queryVector = await this.embedding.embed(message)
    const chunks = this.chunkRepo.findSimilar(queryVector, k)

    if (chunks.length === 0) {
      yield { type: 'token', value: "Je ne trouve pas l'information dans mes documents." }
      yield { type: 'done' }
      return
    }

    yield {
      type: 'sources',
      sources: chunks.map((c) => ({
        source: c.source,
        section: c.section,
        similarity: Math.round(c.similarity * 1000) / 1000,
      })),
    }

    const contextBlock = chunks
      .map((c) => `[${c.source}§${c.section}]\n${c.content}`)
      .join('\n\n---\n\n')

    const stream = this.llm.streamChat(
      [
        { role: 'system', content: `${RAG_SYSTEM_PROMPT}\n\nContexte :\n${contextBlock}` },
        { role: 'user', content: message },
      ],
      signal,
    )

    for await (const chunk of stream) {
      if (chunk.type === 'token') {
        yield { type: 'token', value: chunk.content }
      } else if (chunk.type === 'done') {
        yield { type: 'done' }
      }
    }
  }
}
