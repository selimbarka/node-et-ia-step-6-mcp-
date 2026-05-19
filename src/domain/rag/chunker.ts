import matter from 'gray-matter'
import type { ChunkData } from './Chunk.js'

const CHUNK_SIZE = 500  // approximate tokens (1 token ≈ 4 chars)
const OVERLAP = 50      // overlap in tokens between adjacent chunks

/**
 * Splits a Markdown file into overlapping chunks, preserving section headings.
 * Pure function — no I/O, no side effects.
 */
export function chunkMarkdown(content: string, source: string): ChunkData[] {
  const { data: frontmatter, content: body } = matter(content)
  const title = (frontmatter['title'] as string | undefined) ?? source

  const paragraphs = body.split(/\n\n+/).map((p) => p.trim()).filter(Boolean)

  const chunks: ChunkData[] = []
  let currentChunk = ''
  let currentSection = title
  let position = 0

  const flush = (): void => {
    if (currentChunk.trim()) {
      chunks.push({ source, section: currentSection, position: position++, content: currentChunk.trim() })
    }
  }

  for (const paragraph of paragraphs) {
    const newSection = paragraph.match(/^#{1,3}\s+(.+)/)?.[1]
    if (newSection) {
      currentSection = newSection
    }

    const approxTokens = (currentChunk + paragraph).length / 4

    if (approxTokens > CHUNK_SIZE && currentChunk) {
      flush()
      const overlapChars = OVERLAP * 4
      currentChunk = currentChunk.slice(-overlapChars) + '\n\n' + paragraph
    } else {
      currentChunk = currentChunk ? currentChunk + '\n\n' + paragraph : paragraph
    }
  }

  flush()
  return chunks
}
