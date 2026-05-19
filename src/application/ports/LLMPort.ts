import type { MessageRole } from '../../domain/conversation/Message.js'
import type { ToolCall, ToolDefinition } from '../../domain/agent/Tool.js'

/** Extended role set for LLM calls — includes 'tool' which is never persisted. */
export type LLMRole = MessageRole | 'tool'

export interface LLMMessage {
  role: LLMRole
  content: string
  tool_calls?: ToolCall[]
}

/** A single chunk produced by a streaming LLM call. */
export type LLMStreamChunk =
  | { type: 'token'; content: string }
  | { type: 'tool_calls'; calls: ToolCall[] }
  | { type: 'done' }

/** Outbound port — communicates with a large language model. */
export interface LLMPort {
  /**
   * Streams tokens for a plain chat exchange.
   * The generator terminates with a `done` chunk.
   */
  streamChat(messages: LLMMessage[], signal?: AbortSignal): AsyncGenerator<LLMStreamChunk>

  /**
   * Streams tokens for a chat exchange that may include tool calls.
   * Tool calls are yielded as a `tool_calls` chunk before `done`.
   */
  streamChatWithTools(
    messages: LLMMessage[],
    tools: ToolDefinition[],
    signal?: AbortSignal,
  ): AsyncGenerator<LLMStreamChunk>
}
