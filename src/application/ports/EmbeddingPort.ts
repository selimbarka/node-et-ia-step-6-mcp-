/** Outbound port — computes a dense vector embedding for a text string. */
export interface EmbeddingPort {
  embed(text: string): Promise<number[]>
}
