export interface ToolParameterSchema {
  type: string
  description?: string
}

export interface ToolParameters {
  type: 'object'
  required?: string[]
  properties: Record<string, ToolParameterSchema>
}

/** Tool descriptor in the format expected by Ollama's function-calling API. */
export interface ToolDefinition {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: ToolParameters
  }
}

/** A single tool invocation requested by the LLM. */
export interface ToolCall {
  function: {
    name: string
    arguments: Record<string, unknown>
  }
}
