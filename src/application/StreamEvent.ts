export interface SourceRef {
  source: string
  section: string
  similarity: number
}

/** All events that a streaming use case can emit to its caller. */
export type StreamEvent =
  | { type: 'token'; value: string }
  | { type: 'done' }
  | { type: 'error'; message: string }
  | { type: 'tool_call'; name: string; args: Record<string, unknown> }
  | { type: 'tool_result'; name: string; result: string }
  | { type: 'sources'; sources: SourceRef[] }
