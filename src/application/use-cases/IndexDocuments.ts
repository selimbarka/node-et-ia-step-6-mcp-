import type { ChunkRepository } from '../ports/ChunkRepository.js'
import type { EmbeddingPort } from '../ports/EmbeddingPort.js'
import type { DocumentLoader } from '../ports/DocumentLoader.js'
import { chunkMarkdown } from '../../domain/rag/chunker.js'

export interface IndexResult {
  files: number
  chunks: number
}

/** Scans all documents, chunks them, embeds each chunk, and stores results. */
export class IndexDocuments {
  constructor(
    private readonly loader: DocumentLoader,
    private readonly chunkRepo: ChunkRepository,
    private readonly embedding: EmbeddingPort,
  ) {}

  async execute(): Promise<IndexResult> {
    const documents = await this.loader.loadMarkdownFiles()
    this.chunkRepo.deleteAll()

    let totalChunks = 0

    for (const doc of documents) {
      const chunkData = chunkMarkdown(doc.content, doc.filename)
      for (const chunk of chunkData) {
        const vector = await this.embedding.embed(chunk.content)
        this.chunkRepo.insert({ ...chunk, embedding: vector })
        totalChunks++
      }
    }

    return { files: documents.length, chunks: totalChunks }
  }
}
