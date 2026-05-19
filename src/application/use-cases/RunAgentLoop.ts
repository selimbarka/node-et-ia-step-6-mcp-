import type { LLMPort, LLMMessage } from '../ports/LLMPort.js'
import type { ToolExecutor } from '../ports/ToolExecutor.js'
import type { ToolDefinition, ToolCall } from '../../domain/agent/Tool.js'
import type { StreamEvent } from '../StreamEvent.js'

const MAX_ITERATIONS = 5

/**
 * Agentic loop: calls the LLM, executes any tool calls it requests,
 * feeds results back, and repeats until the model produces a final answer
 * or the iteration limit is reached.
 */
export class RunAgentLoop {
  constructor(
    private readonly llm: LLMPort,
    private readonly tools: ToolExecutor,
    private readonly toolDefinitions: ToolDefinition[],
  ) {}

  async *execute(userMessage: string, signal?: AbortSignal): AsyncGenerator<StreamEvent> {
    const messages: LLMMessage[] = [{ role: 'user', content: userMessage }]

    for (let i = 0; i < MAX_ITERATIONS; i++) {
      let assistantContent = ''
      const toolCalls: ToolCall[] = []

      const stream = this.llm.streamChatWithTools(messages, this.toolDefinitions, signal)

      for await (const chunk of stream) {
        if (chunk.type === 'token') {
          assistantContent += chunk.content
          yield { type: 'token', value: chunk.content }
        } else if (chunk.type === 'tool_calls') {
          toolCalls.push(...chunk.calls)
        }
      }

      messages.push({
        role: 'assistant',
        content: assistantContent,
        ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
      })

      if (!toolCalls.length) {
        yield { type: 'done' }
        return
      }

      for (const tc of toolCalls) {
        const { name, arguments: args } = tc.function
        yield { type: 'tool_call', name, args }

        let result: string
        try {
          result = await this.tools.execute(name, args)
        } catch (err) {
          result = `Erreur: ${err instanceof Error ? err.message : String(err)}`
        }

        yield { type: 'tool_result', name, result }
        messages.push({ role: 'tool', content: result })
      }
    }

    yield { type: 'done' }
  }
}
