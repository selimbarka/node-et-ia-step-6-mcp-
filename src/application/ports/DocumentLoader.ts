export interface LoadedDocument {
  filename: string
  content: string
}

/** Outbound port — reads raw document files from a source (filesystem, S3, …). */
export interface DocumentLoader {
  loadMarkdownFiles(): Promise<LoadedDocument[]>
}
