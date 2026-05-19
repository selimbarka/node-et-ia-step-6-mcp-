/**
 * Outbound port — executes a named tool with validated arguments.
 * Throws if the tool is unknown or the arguments fail validation.
 */
export interface ToolExecutor {
  execute(name: string, args: Record<string, unknown>): Promise<string>
}
