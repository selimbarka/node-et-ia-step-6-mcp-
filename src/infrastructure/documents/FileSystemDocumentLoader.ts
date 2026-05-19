import { readdir, readFile } from 'node:fs/promises'
import { join, extname } from 'node:path'
import type { DocumentLoader, LoadedDocument } from '../../application/ports/DocumentLoader.js'

export class FileSystemDocumentLoader implements DocumentLoader {
  constructor(private readonly directory: string) {}

  async loadMarkdownFiles(): Promise<LoadedDocument[]> {
    const entries = await readdir(this.directory, { recursive: true })
    const markdownFiles = entries.filter((f) => extname(f) === '.md')

    const docs: LoadedDocument[] = []
    for (const filename of markdownFiles) {
      const content = await readFile(join(this.directory, filename), 'utf8')
      docs.push({ filename, content })
    }
    return docs
  }
}
