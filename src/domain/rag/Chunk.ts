export interface ChunkData {
  source: string
  section: string
  position: number
  content: string
}

export interface Chunk extends ChunkData {
  embedding: number[]
}

export interface StoredChunk extends Chunk {
  id: number
}

export interface RankedChunk {
  source: string
  section: string
  content: string
  similarity: number
}
