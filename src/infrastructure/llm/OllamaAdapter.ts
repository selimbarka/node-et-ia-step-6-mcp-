import type { LLMPort, LLMMessage, LLMStreamChunk } from '../../application/ports/LLMPort.js'
import type { EmbeddingPort } from '../../application/ports/EmbeddingPort.js'
import type { ToolDefinition, ToolCall } from '../../domain/agent/Tool.js'

interface OllamaChunk {
  message?: {
    content?: string
    tool_calls?: Array<{
      function: { name: string; arguments: Record<string, unknown> }
    }>
  }
  done?: boolean
}

interface OllamaEmbeddingResponse {
  embedding: number[]
}

export class OllamaAdapter implements LLMPort, EmbeddingPort {
  constructor(
    private readonly baseUrl: string,
    private readonly chatModel: string,
    private readonly embedModel: string,
  ) {}

  async *streamChat(messages: LLMMessage[], signal?: AbortSignal): AsyncGenerator<LLMStreamChunk> {
    yield* this.stream(messages, [], signal)
  }

  async *streamChatWithTools(
    messages: LLMMessage[],
    tools: ToolDefinition[],
    signal?: AbortSignal,
  ): AsyncGenerator<LLMStreamChunk> {
    yield* this.stream(messages, tools, signal)
  }

  async embed(text: string): Promise<number[]> {
    const res = await fetch(`${this.baseUrl}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: this.embedModel, prompt: text }),
    })
    if (!res.ok) throw new Error(`Ollama embeddings error: ${res.status}`)
    const data = (await res.json()) as OllamaEmbeddingResponse
    return data.embedding
  }

  private async *stream(
    messages: LLMMessage[],
    tools: ToolDefinition[],
    signal?: AbortSignal,
  ): AsyncGenerator<LLMStreamChunk> {
    const body: Record<string, unknown> = {
      model: this.chatModel,
      messages,
      stream: true,
    }
    if (tools.length) body['tools'] = tools

    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      const text = await res.text()
      throw new Error(`Ollama chat error ${res.status}: ${text}`)
    }

    if (!res.body) throw new Error('Ollama response has no body')

    for await (const raw of res.body) {
      const lines = Buffer.from(raw).toString('utf8').split('\n').filter(Boolean)
      for (const line of lines) {
        const parsed = JSON.parse(line) as OllamaChunk

        if (parsed.message?.content) {
          yield { type: 'token', content: parsed.message.content }
        }

        const calls = parsed.message?.tool_calls
        if (calls?.length) {
          const mapped: ToolCall[] = calls.map((c) => ({ function: c.function }))
          yield { type: 'tool_calls', calls: mapped }
        }

        if (parsed.done) {
          yield { type: 'done' }
        }
      }
    }
  }
}
